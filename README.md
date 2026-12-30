# NALERO CLEANERS

## Deploy kwenye Railway

1. Railway dashboard → **New Project** → **Deploy from GitHub repo** → chagua `nyangokasara-crypto/NALERO-WEB`.
2. Kwenye service, fungua **Variables** na ongeza variables zilizo hapa chini. Railway itatumia `npm start` na `PORT` yenyewe.
3. Hakikisha repo ya maombi ni **private**, kisha deploy/redeploy service.

| Variable | Thamani |
| --- | --- |
| `GITHUB_REPO` | `nyangokasara-crypto/NALERO-WEB` |
| `ORDERS_REPO` | `owner/jina-la-repo-private` |
| `GITHUB_TOKEN` | Fine-grained GitHub token yenye Contents read/write kwa repos hizo mbili |
| `ADMIN_EMAIL` | Email ya General Admin |
| `ADMIN_PASSWORD` | Nenosiri la General Admin |

Weka token na nenosiri kama Railway variables pekee; usiziweke kwenye GitHub, source code, au ujumbe. Baada ya kuziongeza, Railway itaanzisha deploy upya. General Admin ataingia kwa `ADMIN_EMAIL` na `ADMIN_PASSWORD`; watumiaji wengine wanaongezwa ndani ya paneli ya admin.
