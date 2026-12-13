import assert from "node:assert/strict";
import test from "node:test";
import { getYoutubeVideoId, normalizeYoutubeVideoUrl } from "../src/youtube.js";

test("accepts supported YouTube video URL forms", () => {
  const videoId = "Abcdef123_-";
  const urls = [
    `https://www.youtube.com/watch?v=${videoId}`,
    `https://youtu.be/${videoId}`,
    `https://youtube.com/shorts/${videoId}`,
    `https://m.youtube.com/embed/${videoId}`
  ];

  for (const url of urls) {
    assert.equal(getYoutubeVideoId(url), videoId);
    assert.equal(normalizeYoutubeVideoUrl(url), `https://www.youtube.com/watch?v=${videoId}`);
  }
});

test("rejects insecure, non-YouTube and malformed video URLs", () => {
  const invalidUrls = [
    "http://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://example.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/watch?v=short",
    "not a url"
  ];

  for (const url of invalidUrls) {
    assert.equal(getYoutubeVideoId(url), null);
    assert.equal(normalizeYoutubeVideoUrl(url), null);
  }
});
