import os
import requests
from dotenv import load_dotenv

load_dotenv()

client_id = os.getenv("JAMENDO_CLIENT_ID")


url = "https://api.jamendo.com/v3.0/tracks/"

params = {
    "client_id": client_id,
    "format": "json",
    "limit": 10,
    "vocalinstrumental": "vocal",
    "tags": "pop"
}

response = requests.get(url, params=params, timeout=10)

print(response.status_code)
response.raise_for_status()
data = response.json()

for track in data["results"]:
    print(f"ID: {track['id']}")
    print(f"Song: {track['name']}")
    print(f"Artist: {track['artist_name']}")
    print(f"License: {track['license_ccurl']}")
    print(f"Download allowed: {track['audiodownload_allowed']}")
    print(f"URL: {track['shareurl']}")
    print("-" * 40)