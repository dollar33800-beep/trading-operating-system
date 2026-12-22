/* TIKTOK VIDEO HUB: central configuration.
   Add or remove videos here. Only public post URLs of this form are accepted:
     https://www.tiktok.com/@username/video/1234567890123456789
   (short links such as vm.tiktok.com cannot be used; open the video on tiktok.com and copy the full URL)
   Fields: url (required), category, title, featured (true/false), playlist (playlist id), added (YYYY-MM-DD)
   Categories: market, crypto, forex, india, global, edu, analysis, funny, sad, motivation, other
   Videos approved in the admin review queue (Supabase) are merged in automatically, no code change needed. */
window.TOS_TIKTOK={
  categories:[['market','Market News'],['crypto','Crypto'],['forex','Forex'],['india','Indian Market'],['global','Global Markets'],['edu','Education'],['analysis','Analysis'],['funny','Funny'],['sad','Sad'],['motivation','Motivation'],['other','Other']],
  videos:[
    {url:'https://www.tiktok.com/@charttactix/video/7576375915756653846',category:'edu',title:'Forex for beginners: order blocks and fair value gaps',featured:true,added:'2026-12-22'},
    {url:'https://www.tiktok.com/@charttactix/video/7609065796555312407',category:'edu',title:'Forex education: BUY or SELL?',added:'2026-12-22'},
    {url:'https://www.tiktok.com/@charttactix/video/7574900563393907990',category:'edu',title:'Forex tips for beginners',added:'2026-12-22'},
    /* Example (remove the comment markers and use a real public post):
    {url:'https://www.tiktok.com/@username/video/7000000000000000000',category:'edu',title:'My title',featured:true,playlist:'starter',added:'2026-12-22'}, */
  ],
  /* Custom playlists: played one after another in a single player (max 20 posts each, uses the posts above) */
  playlists:[
    /* {id:'starter',title:'Starter pack',desc:'Short description'} */
  ],
  /* Public TikTok playlists are opened on tiktok.com (TikTok does not allow embedding them here) */
  publicPlaylists:[
    /* {title:'Name',url:'https://www.tiktok.com/@user/playlist/name-1234567890123456789'} */
  ]
};
