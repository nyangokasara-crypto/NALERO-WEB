# NALERO CLEANERS

## Deploy kwenye Railway

1. Railway dashboard → **New Project** → **Deploy from GitHub repo** → chagua `nyangokasara-crypto/NALERO-WEB`.
2. Kwenye service, ongeza **Volume** (mount path `/data`). Maombi, picha na wasimamizi huhifadhiwa humo.
3. Fungua **Variables** na uweke `ADMIN_PASSWORD` (nenosiri la General Admin).

General Admin ni `nyangokasara@gmail.com` (badilisha kwa `ADMIN_EMAIL` ukihitaji). Wasimamizi wengine wanaongezwa ndani ya paneli ya admin.

Kwenye kompyuta yako, `npm start` huhifadhi taarifa kwenye folda `.data/`.
