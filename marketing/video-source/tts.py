import asyncio, json, os, sys
import edge_tts
P = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
async def one(i, text):
    c = edge_tts.Communicate(text, "ar-SA-HamedNeural", rate="-4%", proxy=P, boundary="WordBoundary")
    words = []
    with open(f"{i}.mp3", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["offset"] / 1e7, "d": ch["duration"] / 1e7, "w": ch["text"]})
    json.dump(words, open(f"{i}.json", "w"), ensure_ascii=False)
async def main():
    for line in open("vo.txt", encoding="utf-8"):
        i, text = line.rstrip("\n").split("|", 1)
        await one(i, text)
asyncio.run(main())
