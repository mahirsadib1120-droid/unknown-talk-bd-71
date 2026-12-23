UNKNOWN TALK BD 71 — Starter Website

এটি একটি প্রাথমিক Anonymous Random Chat website starter। Firebase project/config না বসালে live chat কাজ করবে না। Firebase free tier-এ ব্যবহার সীমা আছে; ট্রাফিক বাড়লে খরচ হতে পারে।

সেটআপ:
1) https://console.firebase.google.com/ এ Google account দিয়ে project তৈরি করো।
2) Project-এর Authentication > Sign-in method থেকে Anonymous চালু করো।
3) Realtime Database তৈরি করো। Region বেছে নাও।
4) Database > Rules এ database.rules.json-এর rules বসিয়ে Publish করো।
5) Project settings > Your apps > Web app যোগ করে Firebase config নাও।
6) firebase-config.js-এ নিজের apiKey, authDomain, databaseURL, projectId, appId বসাও।
7) এই ফাইলগুলো GitHub repository-তে upload করো।
8) GitHub repository Settings > Pages > Deploy from branch > main/root বেছে Save করো।
9) HTTPS-এ live URL খুলে Start Chat পরীক্ষা করো।

গুরুত্বপূর্ণ:
- এটি MVP starter, production-ready নিরাপদ matchmaking নয়। Firebase client-side rules দিয়ে পূর্ণ matchmaking abuse prevention করা কঠিন।
- Launch করার আগে matchmaking race condition, room access, message cleanup, spam limits, report/block ও moderation ব্যবস্থা পরীক্ষা করো।
- Stranger-দের সঙ্গে কথা বলার সময় ফোন, ঠিকানা, স্কুল, পাসওয়ার্ড বা ব্যক্তিগত ছবি দিও না।
- কোনো চ্যাট পুরোপুরি গোপন বা নিরাপদ—এমন নিশ্চয়তা দেওয়া যাবে না।
