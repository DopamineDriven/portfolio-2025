"use client";

import type { SearchLimit, SearchResult } from "@/utils/engine";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Engine } from "@/utils/engine";
import { buildVersion, version } from "stockfish/package.json";

const basePath = `/workers/stockfish/stockfish-${buildVersion}-single`;

export function useStockfishSource() {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    let blobUrl: string | undefined;
    const controller = new AbortController();
    const { signal } = controller;

    // Stockfish.js accepts a WASM URL in the worker URL fragment. Share the
    // download even when both engines start together (playing as Black).
    async function load() {
      try {
        const response = await fetch(`${basePath}.wasm?v=${version}`, {
          signal,
          cache: "force-cache"
        });
        if (!response.ok) throw new Error(`Stockfish HTTP ${response.status}`);
        const wasm = await response.blob();
        if (signal.aborted) return;
        blobUrl = URL.createObjectURL(wasm);
        setUrl(`${basePath}.js?v=${version}#${encodeURIComponent(blobUrl)}`);
      } catch (error) {
        if (!signal.aborted) {
          console.error("Stockfish download failed", error);
          setFailed(true);
        }
      }
    }

    // Skip the throwaway mount in development Strict Mode.
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [failed]);

  return { url, failed, retry: () => setFailed(false) };
}

export function useStockfish(
  url: string | null,
  fen: string | null,
  skill: number,
  limit: SearchLimit,
  onResult: (result: SearchResult) => void
) {
  const engine = useRef<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  const complete = useEffectEvent((position: string, result: SearchResult) => {
    if (position === fen) onResult(result);
  });

  useEffect(() => {
    if (!url || failed) return;
    const fail = () => setFailed(true);
    try {
      const client = new Engine(url, fail);
      engine.current = client;
      return () => {
        client.terminate();
        engine.current = null;
      };
    } catch {
      fail();
    }
  }, [url, failed]);

  useEffect(() => {
    if (!url || !fen || failed) return;
    return engine.current?.search({
      fen,
      skill,
      limit,
      complete: result => complete(fen, result)
    });
  }, [url, fen, skill, limit, failed]);

  return { failed, retry: () => setFailed(false) };
}
