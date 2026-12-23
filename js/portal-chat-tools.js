/* Emoji and sticker pickers, last-active labels, and the animated chat pop-ups. */
(function () {
  "use strict";
  const P = window.P985;

  // Each entry is an emoji followed by the words that find it.
  const SETS = [
    ["Smileys", "😀", "😀grin 😃happy 😄smile 😁beam 😆laugh 😅sweat 🤣rofl 😂joy-laugh-cry 🙂slight-smile 🙃upside-down 🫠melting 😉wink 😊blush 😇angel 🥰love-hearts 😍heart-eyes 🤩star-struck 😘kiss 😗kissing 😚kiss-blush 😙kiss-smile 🥲tear-smile 😋yum 😛tongue 😜wink-tongue 🤪zany-crazy 😝tongue-squint 🤑money 🤗hug 🤭giggle 🫢gasp 🫣peek 🤫shush-quiet 🤔think 🫡salute-respect 🤐zip 🤨eyebrow 😐neutral 😑expressionless 😶speechless 🫥invisible 😏smirk 😒unamused 🙄eye-roll 😬grimace 😮‍💨sigh-exhale 🤥liar 😌relieved 😔sad-pensive 😪sleepy 🤤drool 😴sleep 😷mask-sick 🤒fever 🤕hurt 🤢nausea 🤮vomit 🤧sneeze 🥵hot 🥶cold 🥴woozy 😵dizzy 🤯mind-blown 🤠cowboy 🥳party 🥸disguise 😎cool-sunglasses 🤓nerd 🧐monocle 😕confused 🫤meh 😟worried 🙁frown ☹️frowning 😮wow-open-mouth 😯hushed 😲astonished 😳flushed 🥺pleading 🥹holding-tears 😦frown-open 😧anguish 😨fear 😰anxious 😥sad-relieved 😢cry 😭sob-cry 😱scream 😖confounded 😣persevere 😞disappointed 😓downcast 😩weary 😫tired 🥱yawn 😤triumph-huff 😡angry-mad 😠angry 🤬swear 😈devil 👿devil-angry 💀skull-dead ☠️skull-crossbones 💩poop 🤡clown 👹ogre 👺goblin 👻ghost 👽alien 👾alien-monster 🤖robot 😺cat-smile 😸cat-grin 😹cat-joy 😻cat-love 😼cat-smirk 🙀cat-shock 😿cat-cry 😾cat-angry 🙈see-no-evil-monkey 🙉hear-no-evil-monkey 🙊speak-no-evil-monkey"],
    ["People", "👋", "👋wave-hi 🤚raised-back 🖐️hand ✋stop-hand 🖖vulcan 🫱right-hand 🫲left-hand 👌ok 🤌pinched 🤏pinch-small ✌️peace 🤞fingers-crossed 🫰finger-heart 🤟love-you 🤘rock 🤙call-me-shaka 👈left 👉right 👆up 👇down ☝️point-up 🫵you 👍thumbs-up-yes 👎thumbs-down-no ✊fist 👊punch 🤛left-fist 🤜right-fist 👏clap 🙌raise-hooray 🫶heart-hands 👐open-hands 🤲palms 🤝handshake-brother 🙏pray-thanks ✍️write 💅nails 🤳selfie 💪strong-muscle 🦾robot-arm 🦵leg 🦶foot 👂ear 👃nose 🧠brain 🫀heart-organ 🦷tooth 👀eyes-look 👁️eye 👅tongue 👄lips 🫦bite-lip 👶baby 🧒child 👦boy 👧girl 🧑person 👨man 👩woman 🧔beard 👴old-man 👵old-woman 🙅no 🙆ok-person 💁tip 🙋raise-hand 🙇bow 🤦facepalm 🤷shrug 👮police 🕵️detective 💂guard 🥷ninja 👷builder 🤴prince 👸princess 🤵tuxedo 👼angel-baby 🎅santa 🦸hero 🦹villain 🧙wizard 🧛vampire 🧟zombie 💆massage 💇haircut 🚶walk 🏃run 💃dance-woman 🕺dance-man 👯bunny-dancers 🧖sauna 🧗climb 🛌bed 👫couple 👬two-men-brothers 👭two-women 💏kiss-couple 👪family 🗣️speaking 👤silhouette 👥group 🫂hug-people 👣footprints"],
    ["Hearts & symbols", "❤️", "❤️red-heart-love 🩷pink-heart 🧡orange-heart 💛yellow-heart 💚green-heart 💙blue-heart 🩵light-blue-heart 💜purple-heart 🖤black-heart 🩶grey-heart 🤍white-heart 🤎brown-heart 💔broken-heart ❤️‍🔥heart-fire ❤️‍🩹mending-heart 💕two-hearts 💞revolving-hearts 💓beating-heart 💗growing-heart 💖sparkling-heart 💘cupid 💝heart-gift 💟heart-box 💌love-letter 💋kiss-mark 💯hundred-100 💢anger 💥boom 💫dizzy-star 💦sweat-drops 💨dash 🕳️hole 💬speech 💭thought 💤zzz ✨sparkles ⭐star 🌟glowing-star ⚡lightning 🔥fire-lit ✅check-yes ☑️checked ✔️check-mark ❌cross-no ❎cross-box ➕plus ➖minus ❓question ❔white-question ❗exclamation ❕white-exclamation ‼️double-exclamation ⁉️exclamation-question ⚠️warning 🚫banned 🔞eighteen 🛑stop 💲dollar ♻️recycle 🔱trident ⚜️fleur 🔰beginner ♾️infinity 🆗ok-button 🆒cool 🆕new 🆓free 🆘sos 🔴red-circle 🟠orange-circle 🟡yellow-circle 🟢green-circle 🔵blue-circle 🟣purple-circle ⚫black-circle ⚪white-circle 🔔bell 🔕mute 🎵music-note 🎶music-notes ➡️right-arrow ⬅️left-arrow ⬆️up-arrow ⬇️down-arrow 🔄refresh 🔝top 🔜soon"],
    ["Animals & nature", "🐐", "🐶dog 🐱cat 🐭mouse 🐹hamster 🐰rabbit 🦊fox 🐻bear 🐼panda 🐻‍❄️polar-bear 🐨koala 🐯tiger 🦁lion 🐮cow 🐷pig 🐸frog 🐵monkey 🐔chicken 🐧penguin 🐦bird 🐤chick 🦆duck 🦅eagle 🦉owl 🦇bat 🐺wolf 🐗boar 🐴horse 🦄unicorn 🐝bee 🐛bug 🦋butterfly 🐌snail 🐞ladybug 🐜ant 🕷️spider 🦂scorpion 🐢turtle 🐍snake 🦎lizard 🐙octopus 🦑squid 🦐shrimp 🦀crab 🐡blowfish 🐠fish 🐬dolphin 🐳whale 🦈shark 🐊crocodile 🐅tiger-full 🐆leopard 🦍gorilla 🐘elephant 🦛hippo 🦏rhino 🐪camel 🦒giraffe 🦘kangaroo 🐂ox 🐎racehorse 🐑sheep 🐐goat-greatest 🦌deer 🐕dog-full 🐈cat-full 🐓rooster 🦚peacock 🦜parrot 🦢swan 🦩flamingo 🦥sloth 🐉dragon 🐲dragon-face 🐾paws 🌵cactus 🎄christmas-tree 🌲evergreen 🌳tree 🌴palm 🌱seedling 🌿herb ☘️shamrock 🍀clover-luck 🍁maple 🍂fallen-leaf 🍃leaf 🍄mushroom 🌹rose 🥀wilted 🌺hibiscus 🌸cherry-blossom 🌼blossom 🌻sunflower 💐bouquet 🌞sun-face ☀️sun 🌝moon-face 🌚new-moon-face 🌙moon 🌎earth 🪐planet ☁️cloud ⛅partly-cloudy 🌧️rain ⛈️storm ❄️snow ☃️snowman 🌈rainbow 🌊wave-ocean 🌪️tornado ☄️comet"],
    ["Food & drink", "🍕", "🍏green-apple 🍎apple 🍐pear 🍊orange 🍋lemon 🍌banana 🍉watermelon 🍇grapes 🍓strawberry 🫐blueberry 🍒cherry 🍑peach 🥭mango 🍍pineapple 🥥coconut 🥝kiwi 🍅tomato 🍆eggplant 🥑avocado 🥦broccoli 🥒cucumber 🌶️pepper-spicy 🌽corn 🥕carrot 🧄garlic 🧅onion 🥔potato 🥐croissant 🍞bread 🥨pretzel 🧀cheese 🥚egg 🍳fried-egg 🧈butter 🥞pancakes 🧇waffle 🥓bacon 🥩steak 🍗chicken-leg 🍖meat 🌭hot-dog 🍔burger 🍟fries 🍕pizza 🥪sandwich 🌮taco 🌯burrito 🥗salad 🍝spaghetti 🍜ramen-noodles 🍲stew-hotpot 🍛curry 🍣sushi 🍱bento 🥟dumpling 🍤fried-shrimp 🍙rice-ball 🍚rice 🥠fortune-cookie 🥡takeout 🍢oden 🍡dango 🍧shaved-ice 🍨ice-cream 🍦soft-serve 🥧pie 🧁cupcake 🍰cake 🎂birthday-cake 🍮custard 🍭lollipop 🍬candy 🍫chocolate 🍿popcorn 🍩donut 🍪cookie 🥜peanuts 🍯honey 🥛milk ☕coffee 🍵tea 🧃juice 🥤soda 🧋boba-bubble-tea 🍶sake 🍺beer 🍻cheers-beers 🥂cheers-toast 🍷wine 🥃whiskey 🍸cocktail 🍹tropical-drink 🍾champagne 🧊ice 🥢chopsticks 🍽️plate 🍴fork-knife"],
    ["Activities", "🏀", "⚽soccer 🏀basketball 🏈football ⚾baseball 🥎softball 🎾tennis 🏐volleyball 🏉rugby 🥏frisbee 🎱pool-billiards 🏓ping-pong 🏸badminton 🏒hockey 🥍lacrosse 🏏cricket ⛳golf 🏹archery 🎣fishing 🥊boxing 🥋martial-arts 🛹skateboard ⛸️ice-skate 🎿ski 🏂snowboard 🏋️lift-gym 🤼wrestle 🤸cartwheel ⛹️dribble 🤺fencing 🏌️golfer 🧘meditate-yoga 🏄surf 🏊swim 🚴bike 🏆trophy-win 🥇gold-first 🥈silver-second 🥉bronze-third 🏅medal 🎖️military-medal 🎗️ribbon 🎫ticket 🎟️admission 🎪circus 🎭theater 🎨art 🎬movie 🎤mic-karaoke 🎧headphones 🎼score 🎹piano 🥁drum 🎷saxophone 🎺trumpet 🎸guitar 🎻violin 🎲dice 🎯target-bullseye 🎳bowling 🎮video-game 🕹️joystick 🎰slot 🧩puzzle ♟️chess 🃏joker 🀄mahjong ♠️spade ♥️heart-suit ♦️diamond-suit ♣️club-suit 🎉party-congrats 🎊confetti 🎈balloon 🎁gift 🎀bow 🪩disco 🎃halloween-pumpkin 🎆fireworks 🎇sparkler 🧨firecracker 🧧red-envelope 🏮lantern 🎓graduation"],
    ["Travel & places", "✈️", "🚗car 🚕taxi 🚙suv 🚌bus 🏎️race-car 🚓police-car 🚑ambulance 🚒fire-truck 🚐van 🛻pickup 🚚truck 🏍️motorcycle 🛵scooter 🚲bicycle 🛴kick-scooter 🚨siren 🚇subway 🚆train 🚄bullet-train ✈️plane 🛫takeoff 🛬landing 🚀rocket 🛸ufo 🚁helicopter ⛵sailboat 🚤speedboat 🛳️cruise 🚢ship ⚓anchor ⛽gas 🚧construction 🚦traffic-light 🗺️map 🗽statue-liberty-new-york 🗼tower ⛲fountain 🎡ferris-wheel 🎢roller-coaster 🏖️beach 🏝️island 🏔️mountain-snow ⛰️mountain 🌋volcano 🏕️camping ⛺tent 🏠home 🏡house-garden 🏢office 🏨hotel 🏫school 🏛️classical-building 🏟️stadium 🏰castle ⛪church 🕌mosque ⛩️shrine 🌁foggy 🌃night-city 🏙️city 🌅sunrise 🌆dusk 🌇sunset 🌉bridge 🎑moon-viewing 🇺🇸usa-flag 🇨🇳china-flag 🇹🇼taiwan-flag 🇭🇰hong-kong-flag 🇰🇷korea-flag 🇯🇵japan-flag 🇻🇳vietnam-flag 🇵🇭philippines-flag 🇹🇭thailand-flag 🇮🇳india-flag 🇲🇾malaysia-flag 🇸🇬singapore-flag 🇮🇩indonesia-flag 🇰🇭cambodia-flag 🇲🇲myanmar-flag 🇧🇩bangladesh-flag 🇵🇰pakistan-flag 🇨🇦canada-flag 🇲🇽mexico-flag 🇵🇷puerto-rico-flag 🇩🇴dominican-flag 🇧🇷brazil-flag 🇬🇧uk-flag 🇫🇷france-flag 🇮🇹italy-flag 🇪🇸spain-flag 🇩🇪germany-flag 🏁finish-flag 🚩red-flag 🏳️white-flag 🏴black-flag 🏳️‍🌈pride-flag"],
    ["Objects", "💡", "⌚watch 📱phone 💻laptop 🖥️desktop ⌨️keyboard 🖱️mouse 💾save 💿cd 📷camera 📸camera-flash 🎥film-camera 📺tv 📻radio ⏰alarm ⏳hourglass ⌛time-up 🔋battery 🪫low-battery 🔌plug 💡idea-light 🔦flashlight 🕯️candle 💸money-wings 💵cash-dollar 💰money-bag 💳card 🪙coin 💎gem 🧾receipt ⚖️scale 🔧wrench 🔨hammer 🛠️tools ⚙️gear 🧲magnet 💣bomb 🔪knife 🛡️shield 🔮crystal-ball 🧿evil-eye 💈barber 🔭telescope 💊pill 💉syringe 🩹bandage 🚪door 🛏️bed 🛋️couch 🚽toilet 🚿shower 🛁bath 🧴lotion 🧼soap 🧻toilet-paper 🔑key 🧸teddy 🖼️picture 🛍️shopping 🛒cart 📣megaphone-announce 📢loudspeaker ✉️letter 📧email 📦package 📝memo-note 📅calendar 📈chart-up 📉chart-down 📊bar-chart 📋clipboard 📌pin 📍location 📎paperclip ✂️scissors 📚books 📖book 🔖bookmark 🔗link ✏️pencil 🔍search 🔒lock 🔓unlock 👑crown-king 🎩top-hat 🧢cap 👓glasses 🕶️sunglasses 👔tie 👕shirt 👖jeans 🧥coat 👟sneaker 👞shoe 🎒backpack 👜bag 💼briefcase 💍ring 🌂umbrella ☂️rain-umbrella 🪖helmet"],
  ].map(([name, icon, rows]) => ({ name, icon, rows: rows.split(" ").map(row => {
    const at = row.search(/[a-z]/);
    return { emoji: row.slice(0, at), words: row.slice(at).replace(/-/g, " ") };
  }) }));
  P.emojiSets = SETS;

  // A panel attached to a button. Only one is open at a time.
  let closePanel = () => {};
  function panel(anchor, label, cls) {
    const wasOpen = anchor.getAttribute("aria-expanded") === "true";
    closePanel();
    if (wasOpen) return null;
    const box = P.el("div", "p985 p-emoji-popover " + cls);
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", label);
    const close = () => {
      box.remove();
      anchor.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
      closePanel = () => {};
    };
    const outside = e => { if (!box.contains(e.target) && !anchor.contains(e.target)) close(); };
    // A new message scrolling the chat must not close the panel; moving its button should.
    const scroll = e => { if (!box.contains(e.target) && e.target.contains?.(anchor)) close(); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); anchor.focus(); } };
    const show = () => {
      (anchor.closest("dialog") || document.body).append(box);
      if (box.showPopover) { box.setAttribute("popover", "manual"); box.showPopover(); }
      const rect = anchor.getBoundingClientRect(), width = box.offsetWidth, height = box.offsetHeight;
      const above = rect.top >= height + 16;
      box.style.left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8)) + "px";
      box.style.top = Math.max(8, above ? rect.top - height - 10 : Math.min(rect.bottom + 8, window.innerHeight - height - 8)) + "px";
      box.classList.toggle("opens-below", !above);
      anchor.setAttribute("aria-expanded", "true");
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", key, true);
      document.addEventListener("scroll", scroll, true);
      window.addEventListener("resize", close);
      closePanel = close;
    };
    return { box, show, close };
  }
  const RECENT = "985.emoji.recent";
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch { return []; } };

  P.emojiPicker = (input, anchor = input) => {
    const view = panel(anchor, "Choose an emoji", "p-emoji-panel");
    if (!view) return;
    const search = P.field("Search emoji", "search"), tabs = P.el("div", "p-emoji-tabs"), body = P.el("div", "p-emoji-body");
    search.wrap.classList.add("p-emoji-search");
    search.input.placeholder = "Search emoji";
    const pick = emoji => {
      const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
      input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus({ preventScroll: true });
      input.setSelectionRange(start + emoji.length, start + emoji.length);
      try { localStorage.setItem(RECENT, JSON.stringify([emoji, ...recent().filter(e => e !== emoji)].slice(0, 24))); } catch {}
    };
    const section = (title, rows) => {
      const part = P.el("section"), grid = P.el("div", "p-emoji-grid");
      rows.forEach(({ emoji, words }) => {
        const b = P.button(emoji, () => pick(emoji), "p-emoji");
        b.setAttribute("aria-label", words || emoji);
        b.title = words || "";
        grid.append(b);
      });
      part.append(P.el("h3", "p-emoji-heading", title), grid);
      body.append(part);
      return part;
    };
    const words = new Map(SETS.flatMap(s => s.rows.map(r => [r.emoji, r.words])));
    function draw() {
      const q = search.input.value.trim().toLowerCase();
      body.replaceChildren();
      tabs.replaceChildren();
      tabs.hidden = !!q;
      if (q) {
        const found = SETS.flatMap(s => s.rows).filter(r => r.words.includes(q));
        if (found.length) section("Results", found);
        else body.append(P.empty("No emoji found."));
        return;
      }
      const used = recent().map(emoji => ({ emoji, words: words.get(emoji) || "" }));
      const all = [...(used.length ? [{ name: "Recent", icon: "🕘", rows: used }] : []), ...SETS];
      all.forEach(set => {
        const part = section(set.name, set.rows);
        const tab = P.button(set.icon, () => { body.scrollTop = part.offsetTop - body.offsetTop; }, "p-emoji-tab");
        tab.setAttribute("aria-label", set.name);
        tab.title = set.name;
        tabs.append(tab);
      });
    }
    search.input.oninput = draw;
    // Inside the message form, Enter would otherwise send the message.
    search.input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); body.querySelector(".p-emoji")?.click(); } };
    draw();
    view.box.append(search.wrap, tabs, body);
    view.show();
    // On a phone, focusing the search would open the keyboard over the emojis.
    if (window.matchMedia?.("(hover: hover)").matches) search.input.focus({ preventScroll: true });
  };

  /* A sticker is sent as ordinary text such as "🐐 GOAT", so the phone app and
     notifications can always show it. The portal draws the picture instead. */
  const STICKERS = [
    ["🔥 985", "", "985", "#8c2f4f"], ["❤️ NAΦ", "", "NAΦ", "#6d1f3a"], ["🤝 BROTHERS", "🤝", "BROTHERS", "#8c2f4f"], ["🐐 GOAT", "🐐", "GOAT", "#b7791f"],
    ["👑 BIG BRO", "👑", "BIG BRO", "#8c2f4f"], ["🐣 LIL BRO", "🐣", "LIL BRO", "#d97706"], ["🫡 RESPECT", "🫡", "RESPECT", "#1f6f5c"], ["🔥 FIRE", "🔥", "FIRE", "#d9480f"],
    ["🏆 W", "🏆", "BIG W", "#b7791f"], ["📉 L", "📉", "BIG L", "#3b5bdb"], ["💀 I’M DEAD", "💀", "I’M DEAD", "#343a40"], ["😂 LMAO", "😂", "LMAO", "#d97706"],
    ["😭 CRYING", "😭", "CRYING", "#1c7ed6"], ["🔒 LOCKED IN", "🔒", "LOCKED IN", "#343a40"], ["💪 LET’S GO", "💪", "LET’S GO", "#c2255c"], ["💯 FACTS", "💯", "FACTS", "#c92a2a"],
    ["🧢 CAP", "🧢", "CAP", "#1c7ed6"], ["👀 PULL UP", "👀", "PULL UP", "#6741d9"], ["🤙 BET", "🤙", "BET", "#2b8a3e"], ["🚗 ON MY WAY", "🚗", "ON MY WAY", "#c92a2a"],
    ["🎉 CONGRATS", "🎉", "CONGRATS", "#c2255c"], ["🎂 HAPPY BIRTHDAY", "🎂", "HAPPY BDAY", "#c2255c"], ["🙏 THANK YOU", "🙏", "THANK YOU", "#1f6f5c"], ["☀️ GOOD MORNING", "☀️", "GOOD MORNING", "#d97706"],
    ["🌙 GOOD NIGHT", "🌙", "GOOD NIGHT", "#364fc7"], ["🧋 BOBA RUN?", "🧋", "BOBA RUN?", "#865e3c"], ["🍜 LET’S EAT", "🍜", "LET’S EAT", "#c92a2a"], ["❤️ LOVE YOU BRO", "❤️", "LOVE YOU BRO", "#c2255c"],
  ];
  const stickerURL = ([, emoji, label, color], index) => {
    // Longer captions take two lines, sized so the widest one stays inside the sticker.
    const lines = label.length > 8 ? [label.slice(0, label.lastIndexOf(" ")), label.slice(label.lastIndexOf(" ") + 1)] : [label];
    const size = emoji ? Math.min(lines.length > 1 ? 32 : 50, 240 / Math.max(...lines.map(l => l.length))) : 78, tilt = [-6, 5, -4, 7][index % 4];
    const font = "font-family=\"'Arial Black','Arial Rounded MT Bold',Arial,sans-serif\" font-weight=\"900\" text-anchor=\"middle\"";
    // The filter traces a smooth white border around the whole shape, like a cut-out sticker.
    return "data:image/svg+xml," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="4.5"/><feComponentTransfer result="edge"><feFuncA type="linear" slope="18" intercept="-1.4"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="edge" operator="in" result="border"/><feDropShadow in="border" dx="0" dy="3" stdDeviation="3" flood-opacity=".35" result="base"/><feMerge><feMergeNode in="base"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
      `<g filter="url(#s)" transform="rotate(${tilt} 120 120)">${emoji ? `<text x="120" y="${lines.length > 1 ? 122 : 134}" font-size="${lines.length > 1 ? 100 : 112}" text-anchor="middle">${emoji}</text>` : ""}${lines.map((line, i) => `<text x="120" y="${emoji ? (lines.length > 1 ? 166 + i * (size + 2) : 190) : 148}" font-size="${size}" fill="${color}" ${font}>${line}</text>`).join("")}</g></svg>`);
  };
  const stickers = new Map(STICKERS.map((row, i) => [row[0], stickerURL(row, i)]));
  P.stickers = [...stickers.keys()];
  P.sticker = body => {
    const src = stickers.get(body);
    if (!src) return null;
    const img = P.el("img", "p-sticker");
    img.src = src;
    img.alt = body + " sticker";
    img.draggable = false;
    return img;
  };
  P.stickerPicker = (anchor, send) => {
    const view = panel(anchor, "Choose a sticker", "p-sticker-panel");
    if (!view) return;
    const grid = P.el("div", "p-sticker-grid");
    P.stickers.forEach(body => {
      const b = P.button("", () => { view.close(); send(body); }, "p-sticker-choice");
      b.setAttribute("aria-label", "Send " + body + " sticker");
      b.append(P.sticker(body));
      grid.append(b);
    });
    view.box.append(P.el("h3", "p-emoji-heading", "Stickers"), grid);
    view.show();
    grid.firstElementChild.focus({ preventScroll: true });
  };

  // "Active now", "Active 20m ago", or nothing when unknown or a day old.
  P.activeLabel = (value, now = Date.now()) => {
    if (!value) return "";
    const minutes = Math.floor((now - P.date(value).getTime()) / 60000);
    if (minutes < 3) return "Active now";
    if (minutes < 60) return "Active " + minutes + "m ago";
    if (minutes < 1440) return "Active " + Math.floor(minutes / 60) + "h ago";
    return "";
  };

  // A pop-up that eases in and out. closeNow() skips the animation.
  P.popup = (title, content, cls = "") => {
    const d = P.dialog(title, content), nativeClose = d.close;
    let closing = false;
    d.closeNow = () => nativeClose.call(d);
    d.close = () => { if (closing) return; closing = true; d.classList.add("is-closing"); setTimeout(d.closeNow, 140); };
    d.addEventListener("cancel", e => { e.preventDefault(); d.close(); });
    d.classList.add("p-pop-dialog");
    if (cls) d.classList.add(cls);
    const x = d.querySelector(".p-row > button");
    x.textContent = "×";
    x.setAttribute("aria-label", "Close");
    return d;
  };
  // Confirm, then run the action. A failure stays on screen instead of closing.
  P.askTo = ({ title, text, label, run }) => {
    const box = P.el("div", "p-ask"), buttons = P.el("div", "p-ask-actions");
    let d;
    const yes = P.button(label, () => P.run(box, async () => {
      yes.disabled = true;
      try { await run(); d.close(); } finally { yes.disabled = false; }
    }), "p-ask-yes"), no = P.button("Cancel", () => d.close(), "p-ask-no");
    buttons.append(yes, no);
    box.append(P.el("p", "", text), buttons);
    d = P.popup(title, box, "p-ask-dialog");
    no.focus();
  };
  const REASONS = ["Harassment or bullying", "Hate or discrimination", "Sexual or graphic content", "Threats or dangerous content", "Spam or scam", "Privacy violation", "Other"];
  // messages: the other person's recent messages, newest first, as {path, text, who}.
  P.reportChat = (name, messages) => {
    const box = P.el("div", "p-report");
    const d = P.popup("Report", box, "p-report-dialog");
    if (!messages.length) {
      box.append(P.el("p", "p-muted", "There are no messages from " + name + " to report. For anything else, email national@nualphaphi.com."));
      return;
    }
    const choices = (legend, group, rows, checked) => {
      const set = P.el("fieldset", "p-report-choices");
      set.append(P.el("legend", "", legend));
      rows.forEach(([value, text], i) => {
        const label = P.el("label"), input = P.el("input");
        input.type = "radio"; input.name = group; input.value = value; input.checked = checked && i === 0;
        label.append(P.el("span", "", text), input);
        set.append(label);
      });
      return set;
    };
    const why = choices("Why are you reporting this chat?", "why", REASONS.map(r => [r, r]));
    const what = choices("Which message?", "what", messages.map(m => [m.path, m.text]), true);
    const more = P.field("Anything else? (optional)", "textarea");
    more.input.maxLength = 1900;
    more.input.rows = 3;
    const submit = P.button("Submit report", () => P.run(box, async () => {
      submit.disabled = true;
      try {
        await P.call("reportContent", { path: what.querySelector("input:checked").value, reason: why.querySelector("input:checked").value, details: more.input.value.trim() });
        const done = P.el("div", "p-report-done");
        done.append(P.el("span", "p-report-check", "✓"), P.el("h3", "", "Thanks for letting us know"), P.el("p", "p-muted", "Administrators will review it. For anything urgent, email national@nualphaphi.com."), P.button("Done", () => d.close(), "p-btn primary"));
        box.replaceChildren(done);
        done.querySelector("button").focus();
      } finally { submit.disabled = false; }
    }), "p-btn primary");
    submit.disabled = true;
    why.onchange = () => { submit.disabled = false; };
    box.append(why, what, more.wrap, P.el("p", "p-muted", "The message you pick is shared with administrators. " + name + " isn’t told."), submit);
    why.querySelector("input").focus();
  };
})();
