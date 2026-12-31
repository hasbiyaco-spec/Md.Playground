# MD.PlayGround
Creator: **MD.Hasim** (Insta: _md.hasim)

3 map action game: Gaon → gaadi ka safar → Raat ka Registan → chase → Don ka Qila → Trophy.
Akele ya 2 dost online.

## A) GitHub par host karna (free)
1. https://github.com par account banao. Username soch kar rakho, wahi aapke link me aayega.
2. Upar **+** → **New repository**. Naam bilkul `USERNAME.github.io` rakho (apna username). **Public** chuno → Create.
3. `MD_PlayGround.zip` ko extract karo.
4. Repo page par **uploading an existing file** (ya Add file → Upload files) dabao.
   Extract folder ke **andar ki saari cheezein** (index.html, style.css, js, audio, img, ads.txt, privacy.html) drag karo.
   `index.html` repo me sabse upar dikhni chahiye, kisi folder ke andar nahi.
   PC/laptop se aasaan hai, kyunki phone par folder upload aksar nahi hota.
5. **Commit changes** dabao.
6. **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
7. Kuch minute baad game yahan khulega: `https://USERNAME.github.io/`

Update karna ho: nayi file upload karke commit karo, apne aap live ho jayega.
Note: index.html ko seedha double-click karke kholne par audio nahi bajegi. GitHub link se kholo.

## B) 2 dost online kaise khelein
Player 1: **Play with a Friend (Online)** → **Create Room** → code ya link bhejo.
Player 2: link kholo (ya code daal kar **Join** dabao).
Player 1 gaadi chalata hai, Player 2 goli. Player 1 ko game screen par hi rehna hai; wo minimize kare to dono ka game rukta hai.
Ye free PeerJS server use karta hai. Kuch mobile networks connection block karte hain; tab dono WiFi par try karo.

## C) Ads se earning (Google AdSense)

### Pehle ye zaroor padho
- AdSense ke liye **18+ umar** honi chahiye (kam ho to parent ke account se).
- **Gaane:** zip wale gaane AI cover hain (PM Modi ki AI awaaz, dusron ke gaane). Public website par ads ke saath
  chalane se copyright complaint, AdSense rejection ya ban ho sakta hai.
- **Meme clips:** kuch me gaali hai aur kuch political hain. Ads wali site ke liye theek nahi.
- Isliye jab `ADSENSE_CLIENT` bharoge to game **apne aap** gaane aur gaali clips band karke built-in music chalayega
  (`AUDIO_MODE: 'auto'`). `'mine'` karne par sab bajega, par risk aapka.
- Public repo me jo file daali hai use koi bhi download kar sakta hai. Ads lagane se pehle `audio/music` folder aur
  gaali wali clips repo se **hata dena** hi safe hai (game phir bhi chalega).
- GitHub Pages "online business" chalane ke liye nahi hai. Chhota free game theek lagta hai, par bada business banne par
  Cloudflare Pages / Netlify par shift karne ka socho.
- Earning views par depend karti hai. Shuru me bahut kam hoti hai. Apne ads par **khud click mat karna**, account ban hota hai.

### Steps
1. Game pehle live karo (upar wala A).
2. https://adsense.google.com par sign up karo → **Sites → New site** → apna link daalo.
   `github.io` address approve hone ki guarantee nahi hai. Apna domain (jaise mdplayground.in) lene se chance behtar hota hai;
   domain ko Settings → Pages → Custom domain me lagate hain.
3. AdSense jo code/meta tag verify ke liye de, use `index.html` ke `<head>` me paste karo.
4. `ads.txt` me apni line daalo (file me example hai). Ye site ke root par honi chahiye, isliye repo ka naam `USERNAME.github.io` rakha.
5. **Request review**. Kuch din se 2-4 hafte lag sakte hain. Sirf ek game page "low value content" bol kar reject ho sakta hai;
   About / How to Play jaisa likha hua page jodne se madad milti hai.
6. Approve hone par: **Ads → By ad unit → Display ads** banao, uska number lo.
7. `js/config.js` me bharo:
   ```js
   ADSENSE_CLIENT: 'ca-pub-XXXXXXXXXXXXXXXX',
   BANNER_SLOT: '1234567890',
   ```
   Banner menu, game-over aur trophy screen par dikhega (khelte waqt nahi, taaki galti se click na ho).
8. **Map ke beech full-screen ad (optional):** Google "H5 Games Ads" sirf apply karne par milta hai
   (https://adsense.google.com/start/h5-games-ads/). Approve ho to `H5_GAME_ADS: true`, test karke `AD_TEST: false`.
   Ye sirf akele khelte waqt aata hai, online 2-player me nahi.
9. Europe ke visitors ke liye AdSense me **Privacy & messaging** se consent message chalu karo.

### Dusra raasta
Game portals (GameDistribution, GameMonetize, CrazyGames) apne ads lagate hain aur paisa share karte hain.
Unke apne rules aur SDK hote hain; unke liye bhi licensed music aur saaf audio chahiye.

## Files
| file | kaam |
|---|---|
| js/config.js | ads aur audio settings |
| js/sim.js | maps, bots, weapons, levels |
| js/render.js | graphics aur animation |
| js/main.js | controls, menu, online |
| js/net.js | 2-player connection |
