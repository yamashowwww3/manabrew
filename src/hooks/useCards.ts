import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useScryfallStore } from "@/stores/useScryfallStore";
import type { ScryfallListResponse } from "@/types/scryfall";

type CardSearchStatus = "pending" | "error" | "success";

interface CardSearchData {
  pages: ScryfallListResponse[];
}

export function useCardSearch(
  query: string,
  order?: string,
  dir?: string,
  {
    offlineNameQuery,
    preservePrinting,
  }: { offlineNameQuery?: string; preservePrinting?: boolean } = {},
) {
  const locale = useScryfallStore((state) => state.locale);
  const search = useMemo(() => ({ query, order, dir, locale }), [query, order, dir, locale]);
  const [startedSearch, setStartedSearch] = useState(search);
  const requestIdRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const loadingPageRef = useRef<number | null>(null);
  const [pages, setPages] = useState<ScryfallListResponse[]>([]);
  const [status, setStatus] = useState<CardSearchStatus>("pending");
  const [error, setError] = useState<Error | null>(null);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  const startLoading = useCallback((index: number) => {
    loadingPageRef.current = index;
    setIsFetchingNextPage(true);
  }, []);

  const finishLoading = useCallback((requestId: number, index: number) => {
    if (requestId !== requestIdRef.current || loadingPageRef.current !== index) return;
    loadingPageRef.current = null;
    setIsFetchingNextPage(false);
  }, []);

  /** Shows a page of the current search. It may arrive twice, the second time fully translated. */
  const showPage = useCallback(
    (requestId: number, index: number, page: ScryfallListResponse) => {
      if (requestId !== requestIdRef.current) return;
      setPages((current) => [...current.slice(0, index), page, ...current.slice(index + 1)]);
      setStatus("success");
      finishLoading(requestId, index);
    },
    [finishLoading],
  );

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    setStartedSearch(search);
    setPages([]);
    setError(null);

    if (search.query.length === 0) {
      setStatus("pending");
      setIsFetchingNextPage(false);
      return () => controller.abort();
    }

    setStatus("pending");
    startLoading(0);
    useScryfallStore
      .getState()
      .searchCards(search.query, 1, search.order, search.dir, offlineNameQuery, preservePrinting, {
        signal: controller.signal,
        onPage: (page) => showPage(requestId, 0, page),
      })
      .then((page) => showPage(requestId, 0, page))
      .catch((caught) => {
        if (requestId !== requestIdRef.current || controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error("Failed to fetch cards"));
        setStatus("error");
      })
      .finally(() => finishLoading(requestId, 0));
    return () => controller.abort();
  }, [search, offlineNameQuery, preservePrinting, startLoading, finishLoading, showPage]);

  const hasNextPage = pages.at(-1)?.has_more ?? false;

  const fetchNextPage = useCallback(async () => {
    if (query.length === 0 || isFetchingNextPage) return;
    const requestId = requestIdRef.current;
    const index = pages.length;
    const signal = controllerRef.current?.signal;
    startLoading(index);
    try {
      const page = await useScryfallStore
        .getState()
        .searchCards(query, index + 1, order, dir, offlineNameQuery, preservePrinting, {
          signal,
          onPage: (page) => showPage(requestId, index, page),
        });
      showPage(requestId, index, page);
    } catch (caught) {
      if (requestId !== requestIdRef.current || signal?.aborted) return;
      setError(caught instanceof Error ? caught : new Error("Failed to fetch cards"));
      setStatus("error");
    } finally {
      finishLoading(requestId, index);
    }
  }, [
    dir,
    isFetchingNextPage,
    offlineNameQuery,
    order,
    pages.length,
    preservePrinting,
    query,
    startLoading,
    finishLoading,
    showPage,
  ]);

  const data = useMemo<CardSearchData | undefined>(
    () => (pages.length > 0 ? { pages } : undefined),
    [pages],
  );

  const current = startedSearch === search;
  return {
    data: current ? data : undefined,
    error: current ? error : null,
    fetchNextPage,
    hasNextPage: current && hasNextPage,
    isFetchingNextPage: current && isFetchingNextPage,
    status: current ? status : ("pending" as const),
  };
}
