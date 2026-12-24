use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream as StdTcpStream};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};
use sha2::{Digest, Sha256};

const MAX_BODY: usize = 300_000;
const MAX_DECK_JSON: usize = 256_000;
const TOKEN_TTL_SECS: i64 = 30 * 24 * 3600;

fn database_url() -> Option<String> {
    std::env::var("DATABASE_URL").ok().filter(|v| !v.is_empty())
}

fn connect() -> Result<postgres::Client, String> {
    let url = database_url().ok_or("storage_unavailable")?;
    let mut client = postgres::Client::connect(&url, postgres::NoTls)
        .map_err(|e| format!("db_connect: {e}"))?;
    client
        .batch_execute(
            "CREATE TABLE IF NOT EXISTS accounts (nickname TEXT PRIMARY KEY, pin_hash TEXT NOT NULL, created_at BIGINT NOT NULL);
             CREATE TABLE IF NOT EXISTS decks (id BIGSERIAL PRIMARY KEY, nickname TEXT NOT NULL REFERENCES accounts(nickname), name TEXT NOT NULL, format TEXT NOT NULL DEFAULT '', deck_json TEXT NOT NULL, updated_at BIGINT NOT NULL);
             CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, nickname TEXT NOT NULL REFERENCES accounts(nickname), expires_at BIGINT NOT NULL);",
        )
        .map_err(|e| format!("db_init: {e}"))?;
    Ok(client)
}

fn now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn sha256_hex(input: &[u8]) -> String {
    hex(&Sha256::digest(input))
}

pub fn hash_pin(pin: &str, salt: &str) -> String {
    let mut cur = format!("{salt}:{pin}").into_bytes();
    for _ in 0..100_000 {
        cur = Sha256::digest(&cur).to_vec();
    }
    format!("{salt}${}", hex(&cur))
}

pub fn verify_pin(pin: &str, stored: &str) -> bool {
    let Some((salt, _)) = stored.split_once('$') else {
        return false;
    };
    hash_pin(pin, salt) == stored
}

fn random_token() -> String {
    let a = uuid::Uuid::new_v4();
    let b = uuid::Uuid::new_v4();
    format!("{}{}", a.simple(), b.simple())
}

pub fn validate_nickname(n: &str) -> bool {
    let n = n.trim();
    !n.is_empty() && n.chars().count() <= 24 && !n.chars().any(|c| c.is_control())
}

pub fn validate_pin(p: &str) -> bool {
    p.chars().count() >= 4 && p.chars().count() <= 64
}

fn rate_limited(ip: &str) -> bool {
    static MAP: OnceLock<Mutex<HashMap<String, Vec<Instant>>>> = OnceLock::new();
    let map = MAP.get_or_init(|| Mutex::new(HashMap::new()));
    let mut guard = map.lock().unwrap();
    let now = Instant::now();
    let entry = guard.entry(ip.to_string()).or_default();
    entry.retain(|t| now.duration_since(*t) < Duration::from_secs(60));
    if entry.len() >= 10 {
        return true;
    }
    entry.push(now);
    false
}

struct Request {
    method: String,
    path: String,
    headers: HashMap<String, String>,
    body: String,
}

fn read_request(stream: &mut StdTcpStream) -> Option<Request> {
    stream.set_read_timeout(Some(Duration::from_secs(10))).ok()?;
    let mut buf = Vec::new();
    let mut chunk = [0u8; 8192];
    let header_end;
    loop {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 {
            return None;
        }
        buf.extend_from_slice(&chunk[..n]);
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            header_end = pos + 4;
            break;
        }
        if buf.len() > 16_384 {
            return None;
        }
    }
    let head = String::from_utf8_lossy(&buf[..header_end]).to_string();
    let mut lines = head.lines();
    let first = lines.next()?;
    let mut parts = first.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.to_string();
    let mut headers = HashMap::new();
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            headers.insert(k.trim().to_lowercase(), v.trim().to_string());
        }
    }
    let len: usize = headers
        .get("content-length")
        .and_then(|v| v.parse().ok())
        .unwrap_or(0);
    if len > MAX_BODY {
        return None;
    }
    let mut body = buf[header_end..].to_vec();
    while body.len() < len {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&chunk[..n]);
    }
    body.truncate(len);
    Some(Request {
        method,
        path,
        headers,
        body: String::from_utf8_lossy(&body).to_string(),
    })
}

fn respond(stream: &mut StdTcpStream, status: u16, body: &Value) {
    let text = body.to_string();
    let reason = match status {
        200 => "OK",
        201 => "Created",
        400 => "Bad Request",
        401 => "Unauthorized",
        404 => "Not Found",
        409 => "Conflict",
        429 => "Too Many Requests",
        503 => "Service Unavailable",
        _ => "Error",
    };
    let _ = write!(
        stream,
        "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type, Authorization\r\nConnection: close\r\n\r\n{text}",
        text.len()
    );
}

fn err(stream: &mut StdTcpStream, status: u16, code: &str) {
    respond(stream, status, &json!({"error": code}));
}

fn auth_nickname(client: &mut postgres::Client, req: &Request) -> Option<String> {
    let token = req.headers.get("authorization")?.strip_prefix("Bearer ")?;
    let hash = sha256_hex(token.as_bytes());
    let row = client
        .query_opt(
            "SELECT nickname FROM sessions WHERE token_hash=$1 AND expires_at>$2",
            &[&hash, &now_secs()],
        )
        .ok()??;
    Some(row.get(0))
}

fn issue_token(client: &mut postgres::Client, nickname: &str) -> Result<String, String> {
    let token = random_token();
    let hash = sha256_hex(token.as_bytes());
    client
        .execute(
            "INSERT INTO sessions (token_hash, nickname, expires_at) VALUES ($1,$2,$3)",
            &[&hash, &nickname, &(now_secs() + TOKEN_TTL_SECS)],
        )
        .map_err(|e| e.to_string())?;
    Ok(token)
}

fn deck_row(row: &postgres::Row) -> Value {
    json!({
        "id": row.get::<_, i64>(0),
        "name": row.get::<_, String>(1),
        "format": row.get::<_, String>(2),
        "deck_json": row.get::<_, String>(3),
        "updated_at": row.get::<_, i64>(4),
    })
}

pub fn handle_http(stream: StdTcpStream, peer: SocketAddr) {
    let mut stream = stream;
    let Some(req) = read_request(&mut stream) else {
        err(&mut stream, 400, "bad_request");
        return;
    };
    if req.method == "OPTIONS" {
        respond(&mut stream, 200, &json!({}));
        return;
    }
    let path = req.path.split('?').next().unwrap_or("").to_string();
    let is_auth = path == "/api/account/register" || path == "/api/account/login";
    if is_auth && rate_limited(&peer.ip().to_string()) {
        err(&mut stream, 429, "rate_limited");
        return;
    }
    let mut client = match connect() {
        Ok(c) => c,
        Err(e) => {
            tracing::warn!("[account_api] {e}");
            err(&mut stream, 503, "storage_unavailable");
            return;
        }
    };
    let body: Value = serde_json::from_str(&req.body).unwrap_or(json!({}));

    match (req.method.as_str(), path.as_str()) {
        ("POST", "/api/account/register") => {
            let nickname = body["nickname"].as_str().unwrap_or("").trim().to_string();
            let pin = body["pin"].as_str().unwrap_or("");
            if !validate_nickname(&nickname) || !validate_pin(pin) {
                err(&mut stream, 400, "invalid_input");
                return;
            }
            let salt = uuid::Uuid::new_v4().simple().to_string();
            let hash = hash_pin(pin, &salt);
            match client.execute(
                "INSERT INTO accounts (nickname, pin_hash, created_at) VALUES ($1,$2,$3)",
                &[&nickname, &hash, &now_secs()],
            ) {
                Ok(_) => match issue_token(&mut client, &nickname) {
                    Ok(token) => respond(
                        &mut stream,
                        201,
                        &json!({"token": token, "nickname": nickname}),
                    ),
                    Err(_) => err(&mut stream, 503, "storage_unavailable"),
                },
                Err(e) if e.code() == Some(&postgres::error::SqlState::UNIQUE_VIOLATION) => {
                    err(&mut stream, 409, "nickname_taken")
                }
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("POST", "/api/account/login") => {
            let nickname = body["nickname"].as_str().unwrap_or("").trim().to_string();
            let pin = body["pin"].as_str().unwrap_or("");
            let row = client
                .query_opt(
                    "SELECT pin_hash FROM accounts WHERE nickname=$1",
                    &[&nickname],
                )
                .ok()
                .flatten();
            match row {
                Some(r) if verify_pin(pin, &r.get::<_, String>(0)) => {
                    match issue_token(&mut client, &nickname) {
                        Ok(token) => respond(
                            &mut stream,
                            200,
                            &json!({"token": token, "nickname": nickname}),
                        ),
                        Err(_) => err(&mut stream, 503, "storage_unavailable"),
                    }
                }
                _ => err(&mut stream, 401, "invalid_credentials"),
            }
        }
        ("GET", "/api/decks") => {
            let Some(nickname) = auth_nickname(&mut client, &req) else {
                err(&mut stream, 401, "unauthorized");
                return;
            };
            match client.query(
                "SELECT id,name,format,deck_json,updated_at FROM decks WHERE nickname=$1 ORDER BY updated_at DESC",
                &[&nickname],
            ) {
                Ok(rows) => {
                    let decks: Vec<Value> = rows.iter().map(deck_row).collect();
                    respond(&mut stream, 200, &json!({"decks": decks}));
                }
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("POST", "/api/decks") => {
            let Some(nickname) = auth_nickname(&mut client, &req) else {
                err(&mut stream, 401, "unauthorized");
                return;
            };
            let name = body["name"].as_str().unwrap_or("").trim().to_string();
            let format = body["format"].as_str().unwrap_or("").to_string();
            let deck_json = body["deck_json"].as_str().unwrap_or("").to_string();
            if name.is_empty() || name.chars().count() > 100 || deck_json.len() > MAX_DECK_JSON {
                err(&mut stream, 400, "invalid_input");
                return;
            }
            match client.query_one(
                "INSERT INTO decks (nickname,name,format,deck_json,updated_at) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,format,deck_json,updated_at",
                &[&nickname, &name, &format, &deck_json, &now_secs()],
            ) {
                Ok(row) => respond(&mut stream, 201, &deck_row(&row)),
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("PUT", p) if p.starts_with("/api/decks/") => {
            let Some(nickname) = auth_nickname(&mut client, &req) else {
                err(&mut stream, 401, "unauthorized");
                return;
            };
            let Ok(id) = p.trim_start_matches("/api/decks/").parse::<i64>() else {
                err(&mut stream, 400, "invalid_input");
                return;
            };
            let name = body["name"].as_str().unwrap_or("").trim().to_string();
            let format = body["format"].as_str().unwrap_or("").to_string();
            let deck_json = body["deck_json"].as_str().unwrap_or("").to_string();
            if name.is_empty() || deck_json.len() > MAX_DECK_JSON {
                err(&mut stream, 400, "invalid_input");
                return;
            }
            match client.query_opt(
                "UPDATE decks SET name=$1,format=$2,deck_json=$3,updated_at=$4 WHERE id=$5 AND nickname=$6 RETURNING id,name,format,deck_json,updated_at",
                &[&name, &format, &deck_json, &now_secs(), &id, &nickname],
            ) {
                Ok(Some(row)) => respond(&mut stream, 200, &deck_row(&row)),
                Ok(None) => err(&mut stream, 404, "not_found"),
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("DELETE", p) if p.starts_with("/api/decks/") => {
            let Some(nickname) = auth_nickname(&mut client, &req) else {
                err(&mut stream, 401, "unauthorized");
                return;
            };
            let Ok(id) = p.trim_start_matches("/api/decks/").parse::<i64>() else {
                err(&mut stream, 400, "invalid_input");
                return;
            };
            match client.execute(
                "DELETE FROM decks WHERE id=$1 AND nickname=$2",
                &[&id, &nickname],
            ) {
                Ok(0) => err(&mut stream, 404, "not_found"),
                Ok(_) => respond(&mut stream, 200, &json!({"ok": true})),
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        _ => err(&mut stream, 404, "not_found"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pin_hash_roundtrip() {
        let stored = hash_pin("1234", "salt123");
        assert!(verify_pin("1234", &stored));
        assert!(!verify_pin("9999", &stored));
        assert!(!stored.contains("1234"));
    }

    #[test]
    fn validation() {
        assert!(validate_nickname("やましょう"));
        assert!(!validate_nickname(""));
        assert!(!validate_nickname(&"あ".repeat(25)));
        assert!(validate_pin("1234"));
        assert!(!validate_pin("123"));
    }
}
