# NALERO CLEANERS

## Deploy kwenye Railway

1. Unganisha Railway service na GitHub repo `nyangokasara-crypto/NALERO-WEB`.
2. Ongeza Railway Volume kwenye service na weka mount path `/data`.
3. Weka `ADMIN_PASSWORD` kwenye Railway Variables. General Admin ni `nyangokasara@gmail.com`; `ADMIN_EMAIL` inaweza kubadilishwa ukihitaji.
4. Deploy service. App hutumia Railway Volume kuhifadhi taarifa; haitumii GitHub token.

Kwenye kompyuta, `npm start` huhifadhi data ndani ya `.data/`.

## Msaidizi wa AI

- Weka `ANTHROPIC_API_KEY` kwenye Railway Variables. `AI_MODEL` ni ya hiari.
- Wateja wanaweza kuuliza kuhusu huduma na kufuatilia ombi kwa Request ID na namba ya simu.
- Admin aliyeingia anaweza kuuliza kuhusu maombi, miradi na shughuli. Msaidizi hasomi maneno ya siri wala kubadili taarifa.
- Taarifa anazouliza mtumiaji (pamoja na za wateja kwa admin) hutumwa kwa Anthropic ili kupata jibu.
- Kikomo: maswali 20 kwa mgeni kila dakika 10, na 500 kwa siku.

## Service requests and completed projects

- Customer requests persist in `maombi.json` and individual files under `maombi/`. New requests receive a random Request ID and start in `Pending Approval`.
- Admins can approve, reject or update requests, assign staff, provide customer feedback, mark jobs complete, and delete requests.
- Customers can track a request only with its Request ID and matching phone number.
- Completed projects persist in `projects.json`; only published projects appear in the public gallery.
- Optional before/after photos are restricted to JPG, PNG or WebP and limited in size.
- Admin actions are recorded in `activity.json`.
- Existing job gallery images and entries remain on the same Volume.
- Public and admin screens support Kiswahili and English from the language toggle.

## Maombi na miradi iliyokamilika

- Maombi mapya yanahifadhiwa kwenye `maombi.json` na folda ya `maombi/`, kila moja likiwa na Request ID ya kipekee na hali ya awali `Pending Approval`.
- Admin anaweza kuidhinisha, kukataa au kubadili hali, kumkabidhi mfanyakazi, kuongeza maoni, kukamilisha au kufuta ombi.
- Ili kuidhinisha ombi, admin lazima achague siku ya usafi; mteja anaiona anapofuatilia ombi lake.
- Mteja hufuatilia ombi lake kwa Request ID na namba ileile ya simu.
- Miradi hukaa kwenye `projects.json`; miradi iliyochapishwa pekee ndiyo huonekana kwenye gallery ya umma.
- Picha za kabla/baada zinakubaliwa kama JPG, PNG au WebP na ukubwa wake umedhibitiwa.
- Shughuli za admin huandikwa kwenye `activity.json`.
- Kazi na picha zilizokuwepo zinaendelea kutumia Railway Volume hiyo hiyo.
- Tumia kitufe cha lugha juu ya ukurasa kubadili Kiswahili na Kiingereza.
