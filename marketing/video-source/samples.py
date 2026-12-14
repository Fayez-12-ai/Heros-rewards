import asyncio, os, edge_tts
P = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
text = open("vo-saudi.txt", encoding="utf-8").read().splitlines()
line = text[0].split("|", 1)[1] + " " + text[1].split("|", 1)[1]
V = {"1-saudi-male-Hamed": "ar-SA-HamedNeural", "2-saudi-female-Zariyah": "ar-SA-ZariyahNeural",
     "3-kuwaiti-male-Fahed": "ar-KW-FahedNeural", "4-kuwaiti-female-Noura": "ar-KW-NouraNeural",
     "5-emirati-male-Hamdan": "ar-AE-HamdanNeural", "6-emirati-female-Fatima": "ar-AE-FatimaNeural"}
async def main():
    for name, v in V.items():
        await edge_tts.Communicate(line, v, proxy=P).save(f"samples/{name}.mp3")
asyncio.run(main())
