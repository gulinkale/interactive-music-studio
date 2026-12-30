import os
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

client_id = os.getenv("JAMENDO_CLIENT_ID")
track_id = "1045016"

response = requests.get(
    "https://api.jamendo.com/v3.0/tracks/",
    params={
        "client_id": client_id,
        "format": "json",
        "id": track_id
    },
    timeout=10
)

response.raise_for_status()
track = response.json()["results"][0]

if not track["audiodownload_allowed"]:
    raise RuntimeError("Download is not allowed.")

audio_response = requests.get(
    track["audiodownload"],
    timeout=60
)

audio_response.raise_for_status()

output_path = Path("data/audio") / f"{track_id}.mp3"
output_path.write_bytes(audio_response.content)

print(f"Downloaded: {track['name']}")
print(f"Artist: {track['artist_name']}")
print(f"License: {track['license_ccurl']}")
print(f"Saved to: {output_path}")