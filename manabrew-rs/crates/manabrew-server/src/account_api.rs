use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream as StdTcpStream};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};
use sha2::{Digest, Sha256};

const MAX_BODY: usize = 2_000_000;
const MAX_DECK_JSON: usize = 256_000;
const TOKEN_TTL_SECS: i64 = 30 * 24 * 3600;

fn database_url() -> Option<String> {
    std::env::var("DATABASE_URL").ok().filter(|v| !v.is_empty())
}

fn connect() -> Result<postgres::Client, String> {
    let url = database_url().ok_or("storage_unavailable")?;
    let mut client =
        postgres::Client::connect(&url, postgres::NoTls).map_err(|e| format!("db_connect: {e}"))?;
    client
        .batch_execute(
            "CREATE TABLE IF NOT EXISTS accounts (nickname TEXT PRIMARY KEY, pin_hash TEXT NOT NULL, created_at BIGINT NOT NULL);
             CREATE TABLE IF NOT EXISTS decks (id BIGSERIAL PRIMARY KEY, nickname TEXT NOT NULL REFERENCES accounts(nickname), name TEXT NOT NULL, format TEXT NOT NULL DEFAULT '', deck_json TEXT NOT NULL, updated_at BIGINT NOT NULL);
             CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, nickname TEXT NOT NULL REFERENCES accounts(nickname), expires_at BIGINT NOT NULL);
             CREATE TABLE IF NOT EXISTS match_reports (match_key TEXT NOT NULL, reporter TEXT NOT NULL, is_bot BOOLEAN NOT NULL DEFAULT FALSE, payload TEXT NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY (match_key, reporter));
             CREATE TABLE IF NOT EXISTS replays (id TEXT NOT NULL, game_number INTEGER NOT NULL, payload TEXT NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY (id, game_number));",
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
    stream
        .set_read_timeout(Some(Duration::from_secs(10)))
        .ok()?;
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
        ("POST", "/api/match-reports") => {
            if req.body.len() > MAX_MATCH_REPORT {
                err(&mut stream, 400, "report_too_large");
                return;
            }
            let match_key = str_field(&body, "match_key").trim().to_string();
            let reporter = auth_nickname(&mut client, &req)
                .unwrap_or_else(|| str_field(&body, "reporter").trim().to_string());
            if match_key.is_empty()
                || match_key.chars().count() > 128
                || reporter.is_empty()
                || reporter.chars().count() > 64
            {
                err(&mut stream, 400, "invalid_input");
                return;
            }
            let mut stored = body.clone();
            stored["reporter"] = json!(reporter);
            let is_bot = body["is_bot"].as_bool().unwrap_or(false);
            let payload = stored.to_string();
            match client.execute(
                "INSERT INTO match_reports (match_key, reporter, is_bot, payload, created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (match_key, reporter) DO UPDATE SET is_bot=$3, payload=$4, created_at=$5",
                &[&match_key, &reporter, &is_bot, &payload, &now_secs()],
            ) {
                Ok(_) => {
                    // Both players report at the same moment. Reading and queueing
                    // under one lock keeps an older record from landing last.
                    let queue = sheet_queue().lock().unwrap_or_else(|e| e.into_inner());
                    if let Ok(Some(record)) = load_match_record(&mut client, &match_key) {
                        let _ = queue.send(record);
                    }
                    drop(queue);
                    respond(&mut stream, 201, &json!({"ok": true, "match_key": match_key}));
                }
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("POST", "/api/replays") => {
            let id = str_field(&body, "id").to_string();
            let game_number = body["game_number"].as_i64().unwrap_or(0) as i32;
            let payload = str_field(&body, "payload").to_string();
            if !valid_replay_id(&id)
                || !(1..=MAX_REPLAY_GAMES).contains(&game_number)
                || payload.is_empty()
                || payload.len() > MAX_REPLAY_GAME
            {
                err(&mut stream, 400, "invalid_input");
                return;
            }
            // The id is all a viewer holds, so a stored game is never replaced.
            match client.execute(
                "INSERT INTO replays (id, game_number, payload, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (id, game_number) DO NOTHING",
                &[&id, &game_number, &payload, &now_secs()],
            ) {
                Ok(_) => respond(&mut stream, 201, &json!({"ok": true})),
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("GET", p) if p.starts_with("/api/replays/") => {
            let id = p.trim_start_matches("/api/replays/").to_string();
            if !valid_replay_id(&id) {
                err(&mut stream, 404, "not_found");
                return;
            }
            match client.query(
                "SELECT game_number, payload FROM replays WHERE id=$1 ORDER BY game_number ASC",
                &[&id],
            ) {
                Ok(rows) if rows.is_empty() => err(&mut stream, 404, "not_found"),
                Ok(rows) => {
                    let games: Vec<Value> = rows
                        .iter()
                        .map(|row| {
                            json!({
                                "game_number": row.get::<_, i32>(0),
                                "payload": row.get::<_, String>(1),
                            })
                        })
                        .collect();
                    respond(&mut stream, 200, &json!({"games": games}));
                }
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        ("GET", "/api/match-records") => {
            let viewer = if export_authorized(&req) {
                None
            } else {
                match auth_nickname(&mut client, &req) {
                    Some(nickname) => Some(nickname),
                    None => {
                        err(&mut stream, 401, "unauthorized");
                        return;
                    }
                }
            };
            match load_match_records(&mut client) {
                Ok(mut records) => {
                    if let Some(nickname) = &viewer {
                        records.retain(|record| played_in(record, nickname));
                    }
                    if req.path.contains("format=tsv") {
                        respond_text(
                            &mut stream,
                            200,
                            "text/tab-separated-values; charset=utf-8",
                            &match_records_tsv(&records),
                        );
                    } else {
                        respond(&mut stream, 200, &json!({"records": records}));
                    }
                }
                Err(_) => err(&mut stream, 503, "storage_unavailable"),
            }
        }
        _ => err(&mut stream, 404, "not_found"),
    }
}

// ---- Match records (auto aggregation) ----
// Each client reports only its own decklist and sideboard changes.
// The server merges reports that share a match_key into one record.

const MAX_MATCH_REPORT: usize = 1_800_000;
const MAX_REPLAY_GAME: usize = 1_800_000;
const MAX_REPLAY_GAMES: i32 = 9;

fn valid_replay_id(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|b| b.is_ascii_hexdigit())
}

fn str_field<'a>(v: &'a Value, key: &str) -> &'a str {
    v.get(key).and_then(|x| x.as_str()).unwrap_or("")
}

fn game_count(report: &Value) -> usize {
    report
        .get("games")
        .and_then(|v| v.as_array())
        .map_or(0, |games| games.len())
}

pub fn merge_match_reports(reports: &[Value]) -> Value {
    let mut players: Vec<Value> = Vec::new();
    let mut sideboarding: Vec<Value> = Vec::new();
    let mut games: Vec<Value> = Vec::new();
    let mut log: Value = json!(null);
    let mut log_size = (0usize, 0usize);
    let mut base = json!({});
    // Each client reports again as the match goes on, so the score and the
    // winner come from whichever report has seen the most of it.
    let mut by_progress: Vec<&Value> = reports.iter().collect();
    by_progress.sort_by_key(|report| {
        std::cmp::Reverse((!str_field(report, "winner").is_empty(), game_count(report)))
    });
    for report in by_progress {
        for key in [
            "match_key",
            "played_at",
            "best_of",
            "score",
            "winner",
            "is_bot",
            "format",
        ] {
            if base.get(key).is_none() || base[key].is_null() {
                if let Some(v) = report.get(key) {
                    base[key] = v.clone();
                }
            }
        }
        if let Some(list) = report.get("players").and_then(|v| v.as_array()) {
            for player in list {
                let name = str_field(player, "name").to_string();
                if name.is_empty() {
                    continue;
                }
                match players.iter_mut().find(|p| str_field(p, "name") == name) {
                    Some(existing) => {
                        for key in ["deck_name", "decklist", "is_bot", "replay_url"] {
                            let empty = existing
                                .get(key)
                                .map(|v| v.is_null() || v.as_str() == Some(""))
                                .unwrap_or(true);
                            if empty {
                                if let Some(v) = player.get(key) {
                                    existing[key] = v.clone();
                                }
                            }
                        }
                    }
                    None => players.push(player.clone()),
                }
            }
        }
        if let Some(list) = report.get("sideboarding").and_then(|v| v.as_array()) {
            for entry in list {
                let dup = sideboarding.iter().any(|e| {
                    str_field(e, "player") == str_field(entry, "player")
                        && e.get("after_game") == entry.get("after_game")
                });
                if !dup {
                    sideboarding.push(entry.clone());
                }
            }
        }
        if let Some(list) = report.get("games").and_then(|v| v.as_array()) {
            for game in list {
                let number = game.get("game_number").cloned().unwrap_or(json!(0));
                match games
                    .iter_mut()
                    .find(|g| g.get("game_number") == Some(&number))
                {
                    Some(existing) => {
                        for key in ["winner", "first_player", "started_at"] {
                            let empty = existing
                                .get(key)
                                .map(|v| v.is_null() || v.as_str() == Some(""))
                                .unwrap_or(true);
                            if empty {
                                if let Some(v) = game.get(key) {
                                    existing[key] = v.clone();
                                }
                            }
                        }
                    }
                    None => games.push(game.clone()),
                }
            }
        }
        if let Some(candidate) = report.get("log") {
            let size = (game_count(report), candidate.to_string().len());
            if size > log_size {
                log_size = size;
                log = candidate.clone();
            }
        }
    }
    games.sort_by_key(|g| g.get("game_number").and_then(|v| v.as_i64()).unwrap_or(0));
    sideboarding.sort_by_key(|e| e.get("after_game").and_then(|v| v.as_i64()).unwrap_or(0));
    base["players"] = json!(players);
    base["games"] = json!(games);
    base["sideboarding"] = json!(sideboarding);
    base["log"] = log;
    base["reporters"] = json!(reports
        .iter()
        .map(|r| str_field(r, "reporter").to_string())
        .collect::<Vec<_>>());
    base
}

fn tsv_cell(v: &Value) -> String {
    let text = match v {
        Value::String(s) => s.clone(),
        Value::Null => String::new(),
        other => other.to_string(),
    };
    text.replace(['\t', '\r'], " ")
}

fn sideboard_summary(record: &Value, player: &str) -> String {
    let mut parts = Vec::new();
    if let Some(list) = record.get("sideboarding").and_then(|v| v.as_array()) {
        for entry in list.iter().filter(|e| str_field(e, "player") == player) {
            let fmt = |key: &str, sign: &str| -> Vec<String> {
                entry
                    .get(key)
                    .and_then(|v| v.as_array())
                    .map(|items| {
                        items
                            .iter()
                            .map(|i| {
                                format!(
                                    "{}{} {}",
                                    sign,
                                    i.get("count").and_then(|c| c.as_i64()).unwrap_or(0),
                                    str_field(i, "name")
                                )
                            })
                            .collect()
                    })
                    .unwrap_or_default()
            };
            let mut line = format!(
                "G{}後: ",
                entry
                    .get("after_game")
                    .and_then(|v| v.as_i64())
                    .unwrap_or(0)
            );
            let changes: Vec<String> = [fmt("cards_in", "+"), fmt("cards_out", "-")].concat();
            if changes.is_empty() {
                line.push_str("変更なし");
            } else {
                line.push_str(&changes.join(", "));
            }
            parts.push(line);
        }
    }
    parts.join(" / ")
}

pub fn match_records_tsv(records: &[Value]) -> String {
    let header = [
        "対戦日時",
        "プレイヤー1",
        "デッキ1",
        "プレイヤー2",
        "デッキ2",
        "スコア",
        "マッチ勝者",
        "Bot戦",
        "各ゲーム勝者",
        "先手",
        "サイドボード1",
        "サイドボード2",
        "デッキリスト1",
        "デッキリスト2",
        "ゲームログJSON",
        "マッチID",
        "リプレイ1",
        "リプレイ2",
    ];
    let mut out = header.join("\t");
    out.push('\n');
    for record in records {
        let players = record
            .get("players")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let player = |i: usize| players.get(i).cloned().unwrap_or(json!({}));
        let games = record
            .get("games")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let winners: Vec<String> = games
            .iter()
            .map(|g| {
                let w = str_field(g, "winner");
                if w.is_empty() {
                    "引き分け".into()
                } else {
                    w.into()
                }
            })
            .collect();
        let firsts: Vec<String> = games
            .iter()
            .map(|g| str_field(g, "first_player").to_string())
            .collect();
        let score = record
            .get("score")
            .and_then(|v| v.as_array())
            .map(|list| {
                list.iter()
                    .map(|s| {
                        format!(
                            "{} {}",
                            str_field(s, "username"),
                            s.get("wins").and_then(|w| w.as_i64()).unwrap_or(0)
                        )
                    })
                    .collect::<Vec<_>>()
                    .join(" - ")
            })
            .unwrap_or_default();
        let cells = [
            tsv_cell(&record["played_at"]),
            tsv_cell(&player(0)["name"]),
            tsv_cell(&player(0)["deck_name"]),
            tsv_cell(&player(1)["name"]),
            tsv_cell(&player(1)["deck_name"]),
            score,
            tsv_cell(&record["winner"]),
            if record["is_bot"].as_bool().unwrap_or(false) {
                "Bot".into()
            } else {
                String::new()
            },
            winners.join(", "),
            firsts.join(", "),
            sideboard_summary(record, str_field(&player(0), "name")),
            sideboard_summary(record, str_field(&player(1), "name")),
            tsv_cell(&player(0)["decklist"]),
            tsv_cell(&player(1)["decklist"]),
            tsv_cell(&record["log"]),
            tsv_cell(&record["match_key"]),
            tsv_cell(&player(0)["replay_url"]),
            tsv_cell(&player(1)["replay_url"]),
        ];
        out.push_str(&cells.join("\t"));
        out.push('\n');
    }
    out
}

fn played_in(record: &Value, nickname: &str) -> bool {
    record
        .get("reporters")
        .and_then(|v| v.as_array())
        .is_some_and(|list| list.iter().any(|name| name.as_str() == Some(nickname)))
}

fn load_match_record(
    client: &mut postgres::Client,
    match_key: &str,
) -> Result<Option<Value>, String> {
    let rows = client
        .query(
            "SELECT payload FROM match_reports WHERE match_key = $1 ORDER BY created_at ASC",
            &[&match_key],
        )
        .map_err(|e| e.to_string())?;
    let mut reports: Vec<Value> = Vec::new();
    for row in rows {
        let payload: String = row.get(0);
        if let Ok(value) = serde_json::from_str::<Value>(&payload) {
            reports.push(value);
        }
    }
    if reports.is_empty() {
        return Ok(None);
    }
    Ok(Some(merge_match_reports(&reports)))
}

fn load_match_records(client: &mut postgres::Client) -> Result<Vec<Value>, String> {
    let rows = client
        .query(
            "SELECT match_key, payload FROM match_reports ORDER BY created_at ASC",
            &[],
        )
        .map_err(|e| e.to_string())?;
    let mut order: Vec<String> = Vec::new();
    let mut grouped: HashMap<String, Vec<Value>> = HashMap::new();
    for row in rows {
        let key: String = row.get(0);
        let payload: String = row.get(1);
        let Ok(value) = serde_json::from_str::<Value>(&payload) else {
            continue;
        };
        if !grouped.contains_key(&key) {
            order.push(key.clone());
        }
        grouped.entry(key).or_default().push(value);
    }
    Ok(order
        .iter()
        .map(|key| merge_match_reports(&grouped[key]))
        .collect())
}

/// Records waiting for the sheet. One thread sends them in order, because the
/// sheet script does not cope with two updates of the same row at once.
fn sheet_queue() -> &'static Mutex<Sender<Value>> {
    static QUEUE: OnceLock<Mutex<Sender<Value>>> = OnceLock::new();
    QUEUE.get_or_init(|| {
        let (sender, records) = channel::<Value>();
        std::thread::spawn(move || {
            let Ok(runtime) = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
            else {
                return;
            };
            for record in records {
                runtime.block_on(send_to_sheet(record));
            }
        });
        Mutex::new(sender)
    })
}

async fn send_to_sheet(record: Value) {
    let Ok(url) = std::env::var("MATCH_SHEET_WEBHOOK_URL") else {
        return;
    };
    if url.is_empty() {
        return;
    }
    let secret = std::env::var("MATCH_SHEET_SECRET").unwrap_or_default();
    let body = json!({"secret": secret, "record": record});
    match reqwest::Client::new()
        .post(&url)
        .json(&body)
        .timeout(Duration::from_secs(15))
        .send()
        .await
    {
        Ok(resp) => {
            tracing::info!("[match_records] sheet webhook status {}", resp.status())
        }
        Err(e) => tracing::warn!("[match_records] sheet webhook failed: {e}"),
    }
}

fn export_authorized(req: &Request) -> bool {
    if let Ok(token) = std::env::var("MATCH_EXPORT_TOKEN") {
        if !token.is_empty() {
            let query_token = req
                .path
                .split('?')
                .nth(1)
                .and_then(|q| {
                    q.split('&')
                        .find_map(|pair| pair.strip_prefix("token="))
                        .map(|v| v.to_string())
                })
                .unwrap_or_default();
            let bearer = req
                .headers
                .get("authorization")
                .and_then(|v| v.strip_prefix("Bearer "))
                .unwrap_or("");
            return query_token == token || bearer == token;
        }
    }
    false
}

fn respond_text(stream: &mut StdTcpStream, status: u16, content_type: &str, text: &str) {
    let _ = write!(
        stream,
        "HTTP/1.1 {status} OK\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n{text}",
        text.len()
    );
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

    #[test]
    fn replay_ids_are_32_hex_digits() {
        assert!(valid_replay_id("0123456789abcdef0123456789abcdef"));
        assert!(!valid_replay_id("0123456789abcdef"));
        assert!(!valid_replay_id("0123456789abcdef0123456789abcde/"));
    }

    #[test]
    fn merge_takes_the_score_from_the_furthest_report() {
        let early = json!({"match_key":"m1","reporter":"alice","winner":"",
            "score":[{"username":"alice","wins":1},{"username":"bob","wins":0}],
            "games":[{"game_number":1,"winner":"alice"}],
            "log":{"games":["a much longer log than the other one"]}});
        let late = json!({"match_key":"m1","reporter":"bob","winner":"bob",
            "score":[{"username":"alice","wins":1},{"username":"bob","wins":2}],
            "games":[{"game_number":1,"winner":"alice"},{"game_number":2,"winner":"bob"},{"game_number":3,"winner":"bob"}],
            "log":{"games":[1,2,3]}});
        let merged = merge_match_reports(&[early, late]);
        assert_eq!(merged["winner"], "bob");
        assert_eq!(merged["score"][1]["wins"], 2);
        assert_eq!(merged["games"].as_array().unwrap().len(), 3);
        assert_eq!(merged["log"]["games"], json!([1, 2, 3]));
    }
    #[test]
    fn merge_reports_combines_both_players() {
        let a = json!({"match_key":"m1","reporter":"alice","played_at":"2026-12-24T10:00:00Z","best_of":3,
            "score":[{"username":"alice","wins":2},{"username":"bob","wins":1}],"winner":"alice","is_bot":false,
            "players":[{"name":"alice","deck_name":"Dimir","decklist":"4 Island","replay_url":"https://example.test/replay/a"},{"name":"bob","deck_name":"MonoR","decklist":""}],
            "games":[{"game_number":1,"winner":"alice","first_player":"alice"}],
            "sideboarding":[{"player":"alice","after_game":1,"cards_in":[{"name":"Duress","count":2}],"cards_out":[]}],
            "log":{"games":[1]}});
        let b = json!({"match_key":"m1","reporter":"bob","winner":"alice","is_bot":false,
            "players":[{"name":"bob","deck_name":"MonoR","decklist":"4 Mountain","replay_url":"https://example.test/replay/b"},{"name":"alice","deck_name":"Dimir","decklist":""}],
            "games":[{"game_number":1,"winner":"alice","first_player":""}],
            "sideboarding":[{"player":"bob","after_game":1,"cards_in":[],"cards_out":[{"name":"Shock","count":1}]}],
            "log":{"games":[1,2,3]}});
        let merged = merge_match_reports(&[a, b]);
        let players = merged["players"].as_array().unwrap();
        assert_eq!(players.len(), 2);
        assert_eq!(players[0]["decklist"], "4 Island");
        assert_eq!(players[1]["decklist"], "4 Mountain");
        assert_eq!(merged["sideboarding"].as_array().unwrap().len(), 2);
        assert_eq!(merged["games"][0]["first_player"], "alice");
        let tsv = match_records_tsv(&[merged]);
        assert!(tsv.contains("alice"));
        assert!(tsv.contains("+2 Duress"));
        assert!(tsv.contains("-1 Shock"));
        assert!(tsv
            .trim_end()
            .ends_with("m1\thttps://example.test/replay/a\thttps://example.test/replay/b"));
    }
}
