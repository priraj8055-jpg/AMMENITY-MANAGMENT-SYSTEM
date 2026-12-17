// generate_dish_svgs.js - Generates 30 dedicated, dish-accurate vector illustrations for South Indian Menu
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, 'public', 'images', 'dishes');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function baseSVG(title, subtitle, bodyContent, bgStart = '#fef3c7', bgEnd = '#fde68a') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="100%" height="100%">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgStart}" />
      <stop offset="100%" stop-color="${bgEnd}" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity="0.15" />
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)" />
  <!-- Banana Leaf / Plate Base -->
  <ellipse cx="200" cy="135" rx="155" ry="95" fill="#15803d" opacity="0.9" />
  <ellipse cx="200" cy="135" rx="145" ry="85" fill="#16a34a" />
  <line x1="55" y1="135" x2="345" y2="135" stroke="#14532d" stroke-width="2" opacity="0.4" />
  <path d="M100 85 L140 135 M180 65 L210 135 M260 70 L275 135 M120 185 L150 135 M200 205 L220 135 M280 195 L290 135" stroke="#14532d" stroke-width="1.5" opacity="0.3" />
  
  <!-- Dish Content -->
  ${bodyContent}

  <!-- Title Badge Banner -->
  <rect x="0" y="218" width="400" height="42" fill="rgba(15, 23, 42, 0.85)" />
  <text x="200" y="236" font-family="-apple-system, sans-serif" font-size="14" font-weight="800" fill="#ffffff" text-anchor="middle">${title}</text>
  <text x="200" y="251" font-family="-apple-system, sans-serif" font-size="11" font-weight="600" fill="#fde047" text-anchor="middle">${subtitle}</text>
</svg>`;
}

const dishes = {
  // ----------------- IDLI -----------------
  'plain-idli': baseSVG('Plain Idli', 'Soft, fluffy steamed rice cakes with chutney & sambar', `
    <!-- Chutney Katori -->
    <circle cx="105" cy="100" r="28" fill="#e2e8f0" filter="url(#shadow)" />
    <circle cx="105" cy="100" r="24" fill="#f8fafc" />
    <circle cx="105" cy="100" r="2" fill="#0f172a" /><circle cx="108" cy="98" r="1.5" fill="#0f172a" /><circle cx="102" cy="104" r="1.5" fill="#15803d" />
    <!-- Sambar Katori -->
    <circle cx="295" cy="100" r="28" fill="#e2e8f0" filter="url(#shadow)" />
    <circle cx="295" cy="100" r="24" fill="#ea580c" />
    <circle cx="292" cy="98" r="4" fill="#ca8a04" /><path d="M298 96 Q302 104 294 106" stroke="#15803d" stroke-width="2" fill="none" />
    <!-- Two Steamed Idlis -->
    <ellipse cx="165" cy="140" rx="42" ry="32" fill="#ffffff" filter="url(#shadow)" />
    <ellipse cx="165" cy="138" rx="38" ry="28" fill="#fdfdfd" />
    <ellipse cx="235" cy="140" rx="42" ry="32" fill="#ffffff" filter="url(#shadow)" />
    <ellipse cx="235" cy="138" rx="38" ry="28" fill="#fdfdfd" />
  `),

  'button-idli': baseSVG('Button Idli', '14 mini idlis immersed in aromatic sambar & ghee', `
    <!-- Sambar Bowl -->
    <ellipse cx="200" cy="135" rx="120" ry="70" fill="#c2410c" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="114" ry="65" fill="#ea580c" />
    <!-- Floating mini button idlis -->
    <circle cx="140" cy="120" r="12" fill="#ffffff" />
    <circle cx="170" cy="115" r="12" fill="#ffffff" />
    <circle cx="200" cy="110" r="12" fill="#ffffff" />
    <circle cx="230" cy="115" r="12" fill="#ffffff" />
    <circle cx="260" cy="120" r="12" fill="#ffffff" />
    <circle cx="150" cy="145" r="12" fill="#ffffff" />
    <circle cx="180" cy="140" r="12" fill="#ffffff" />
    <circle cx="210" cy="140" r="12" fill="#ffffff" />
    <circle cx="240" cy="145" r="12" fill="#ffffff" />
    <circle cx="170" cy="165" r="11" fill="#ffffff" />
    <circle cx="200" cy="165" r="11" fill="#ffffff" />
    <circle cx="230" cy="165" r="11" fill="#ffffff" />
    <!-- Ghee Drizzle & Cilantro -->
    <path d="M160 120 Q200 135 240 125" stroke="#facc15" stroke-width="4" fill="none" opacity="0.8" />
    <circle cx="190" cy="130" r="3" fill="#15803d" /><circle cx="215" cy="125" r="3" fill="#15803d" />
  `),

  'rava-idli': baseSVG('Rava Idli', 'Spiced semolina cakes with roasted cashews & carrots', `
    <!-- Chutney Katoris -->
    <circle cx="95" cy="100" r="24" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="305" cy="100" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Two Rava Idlis (speckled cream texture) -->
    <ellipse cx="160" cy="140" rx="44" ry="34" fill="#fef08a" filter="url(#shadow)" />
    <ellipse cx="160" cy="138" rx="40" ry="30" fill="#fef9c3" />
    <!-- Cashew on top -->
    <path d="M152 130 C150 125 165 125 168 132 C170 138 160 140 152 130" fill="#d97706" />
    <!-- Speckles (mustard seeds & carrot flecks) -->
    <circle cx="145" cy="145" r="1.5" fill="#1e293b" /><circle cx="175" cy="140" r="1.5" fill="#1e293b" /><circle cx="160" cy="150" r="1.5" fill="#1e293b" />
    <rect x="140" y="135" width="4" height="2" fill="#f97316" /><rect x="170" y="145" width="4" height="2" fill="#f97316" />

    <ellipse cx="240" cy="140" rx="44" ry="34" fill="#fef08a" filter="url(#shadow)" />
    <ellipse cx="240" cy="138" rx="40" ry="30" fill="#fef9c3" />
    <path d="M232 130 C230 125 245 125 248 132 C250 138 240 140 232 130" fill="#d97706" />
    <circle cx="225" cy="145" r="1.5" fill="#1e293b" /><circle cx="255" cy="140" r="1.5" fill="#1e293b" />
    <rect x="220" y="135" width="4" height="2" fill="#f97316" /><rect x="250" y="145" width="4" height="2" fill="#f97316" />
  `),

  'kanchipuram-idli': baseSVG('Kanchipuram Idli', 'Temple-style idli with black pepper, cumin & ginger', `
    <!-- Chutney & Ghee Katoris -->
    <circle cx="95" cy="95" r="24" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="305" cy="95" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Traditional Thick Steamed Idlis with Visible Whole Peppercorns -->
    <ellipse cx="160" cy="142" rx="44" ry="34" fill="#fefce8" filter="url(#shadow)" />
    <ellipse cx="160" cy="139" rx="40" ry="30" fill="#fef9c3" />
    <!-- Whole Black Peppercorns -->
    <circle cx="145" cy="132" r="3.5" fill="#0f172a" /><circle cx="170" cy="138" r="3.5" fill="#0f172a" /><circle cx="155" cy="150" r="3" fill="#0f172a" />
    <!-- Cumin and Curry leaf bits -->
    <line x1="148" y1="140" x2="154" y2="142" stroke="#78350f" stroke-width="2" />
    <path d="M162 145 Q168 142 165 148" stroke="#166534" stroke-width="2" fill="none" />

    <ellipse cx="240" cy="142" rx="44" ry="34" fill="#fefce8" filter="url(#shadow)" />
    <ellipse cx="240" cy="139" rx="40" ry="30" fill="#fef9c3" />
    <circle cx="225" cy="132" r="3.5" fill="#0f172a" /><circle cx="250" cy="138" r="3.5" fill="#0f172a" /><circle cx="235" cy="150" r="3" fill="#0f172a" />
    <line x1="228" y1="140" x2="234" y2="142" stroke="#78350f" stroke-width="2" />
  `),

  'podi-idli': baseSVG('Podi Idli', 'Idlis generously coated with spicy gun powder & sesame oil', `
    <!-- Two Idlis visibly drenched in reddish-orange podi spice -->
    <ellipse cx="155" cy="140" rx="44" ry="34" fill="#c2410c" filter="url(#shadow)" />
    <ellipse cx="155" cy="138" rx="40" ry="30" fill="#ea580c" />
    <!-- Heavy Podi grains coating -->
    <circle cx="140" cy="130" r="2" fill="#7f1d1d" /><circle cx="150" cy="125" r="2.5" fill="#7f1d1d" /><circle cx="165" cy="130" r="2" fill="#7f1d1d" />
    <circle cx="135" cy="145" r="2.5" fill="#fbbf24" /><circle cx="155" cy="145" r="3" fill="#fbbf24" /><circle cx="170" cy="145" r="2.5" fill="#fbbf24" />
    <circle cx="145" cy="155" r="2" fill="#7f1d1d" /><circle cx="165" cy="155" r="2" fill="#fbbf24" />

    <ellipse cx="245" cy="140" rx="44" ry="34" fill="#c2410c" filter="url(#shadow)" />
    <ellipse cx="245" cy="138" rx="40" ry="30" fill="#ea580c" />
    <circle cx="230" cy="130" r="2" fill="#7f1d1d" /><circle cx="240" cy="125" r="2.5" fill="#7f1d1d" /><circle cx="255" cy="130" r="2" fill="#7f1d1d" />
    <circle cx="225" cy="145" r="2.5" fill="#fbbf24" /><circle cx="245" cy="145" r="3" fill="#fbbf24" /><circle cx="260" cy="145" r="2.5" fill="#fbbf24" />
    <!-- Glistening oil sheen -->
    <path d="M130 135 Q155 125 180 135" stroke="#fde047" stroke-width="2" fill="none" opacity="0.6" />
    <path d="M220 135 Q245 125 270 135" stroke="#fde047" stroke-width="2" fill="none" opacity="0.6" />
  `),

  // ----------------- DOSA -----------------
  'plain-dosa': baseSVG('Plain Dosa', 'Golden crispy thin crepe with trio of chutneys', `
    <!-- Chutney cups -->
    <circle cx="85" cy="85" r="22" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="135" cy="75" r="20" fill="#ef4444" filter="url(#shadow)" />
    <circle cx="315" cy="85" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Long Rolled Golden Crispy Dosa -->
    <path d="M70 150 C70 120 330 120 330 150 C330 180 70 180 70 150 Z" fill="#b45309" filter="url(#shadow)" />
    <path d="M75 148 C75 124 325 124 325 148 C325 174 75 174 75 148 Z" fill="#d97706" />
    <path d="M85 146 C85 130 315 130 315 146 C315 166 85 166 85 146 Z" fill="#f59e0b" />
    <!-- Golden brown roasted lines -->
    <line x1="120" y1="135" x2="120" y2="160" stroke="#78350f" stroke-width="3" opacity="0.6" />
    <line x1="180" y1="132" x2="180" y2="162" stroke="#78350f" stroke-width="4" opacity="0.7" />
    <line x1="240" y1="133" x2="240" y2="161" stroke="#78350f" stroke-width="3" opacity="0.6" />
  `),

  'masala-dosa': baseSVG('Masala Dosa', 'Folded crispy dosa revealing yellow spiced potato masala', `
    <!-- Chutneys & Sambar -->
    <circle cx="80" cy="80" r="22" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="320" cy="80" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Folded Half-Moon Dosa with Potato Filling peaking out -->
    <path d="M75 160 C75 105 325 105 325 160 Z" fill="#d97706" filter="url(#shadow)" />
    <path d="M80 158 C80 110 320 110 320 158 Z" fill="#f59e0b" />
    <!-- Spiced Potato Masala (Yellow filling peaking through center opening) -->
    <ellipse cx="200" cy="155" rx="55" ry="22" fill="#eab308" filter="url(#shadow)" />
    <circle cx="180" cy="152" r="3" fill="#15803d" /><circle cx="215" cy="154" r="3" fill="#15803d" />
    <circle cx="195" cy="158" r="2" fill="#78350f" /><rect x="202" y="150" width="8" height="3" fill="#f97316" />
    <!-- Crisp edges -->
    <path d="M120 125 Q200 115 280 125" stroke="#92400e" stroke-width="3" fill="none" opacity="0.7" />
  `),

  'mysore-masala-dosa': baseSVG('Mysore Masala Dosa', 'Lined with fiery red chili chutney & filled with potato', `
    <circle cx="80" cy="80" r="22" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="320" cy="80" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Folded Crepe -->
    <path d="M75 160 C75 105 325 105 325 160 Z" fill="#b45309" filter="url(#shadow)" />
    <path d="M80 158 C80 110 320 110 320 158 Z" fill="#d97706" />
    <!-- Distinct Spicy Red Paste Under-layer -->
    <path d="M120 156 Q200 135 280 156" stroke="#b91c1c" stroke-width="8" stroke-linecap="round" fill="none" />
    <!-- Potato Masala Center -->
    <ellipse cx="200" cy="152" rx="45" ry="18" fill="#eab308" />
    <circle cx="185" cy="150" r="2.5" fill="#15803d" /><circle cx="210" cy="152" r="2.5" fill="#15803d" />
  `),

  'onion-dosa': baseSVG('Onion Dosa', 'Dosa studded with caramelized chopped onions & green chilies', `
    <!-- Dosa Base -->
    <ellipse cx="200" cy="140" rx="125" ry="60" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="138" rx="120" ry="56" fill="#f59e0b" />
    <!-- Roasted Brown Swirl Marks -->
    <ellipse cx="200" cy="138" rx="80" ry="38" fill="none" stroke="#b45309" stroke-width="4" opacity="0.7" />
    <ellipse cx="200" cy="138" rx="40" ry="20" fill="none" stroke="#78350f" stroke-width="5" opacity="0.7" />
    <!-- Visible Chopped Red/Purple Onions all over surface -->
    <rect x="130" y="125" width="8" height="6" rx="2" fill="#a855f7" opacity="0.85" />
    <rect x="155" y="140" width="9" height="7" rx="2" fill="#a855f7" opacity="0.85" />
    <rect x="180" y="120" width="8" height="6" rx="2" fill="#9333ea" opacity="0.85" />
    <rect x="210" y="145" width="9" height="7" rx="2" fill="#a855f7" opacity="0.85" />
    <rect x="235" y="125" width="8" height="6" rx="2" fill="#9333ea" opacity="0.85" />
    <rect x="260" y="135" width="8" height="6" rx="2" fill="#a855f7" opacity="0.85" />
    <!-- Green Chilies & Curry Leaves -->
    <circle cx="145" cy="135" r="3" fill="#15803d" /><circle cx="195" cy="138" r="3" fill="#15803d" /><circle cx="225" cy="130" r="3" fill="#15803d" />
  `),

  'ghee-roast-dosa': baseSVG('Ghee Roast Dosa', 'Ultra-crispy golden cone roasted in pure country ghee', `
    <!-- Chutney Katoris -->
    <circle cx="75" cy="85" r="22" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="325" cy="85" r="24" fill="#ea580c" filter="url(#shadow)" />
    <!-- Distinct Cone Shaped Ghee Roast -->
    <polygon points="200,60 110,185 290,185" fill="#78350f" filter="url(#shadow)" />
    <polygon points="200,65 116,182 284,182" fill="#b45309" />
    <polygon points="200,75 125,178 275,178" fill="#d97706" />
    <!-- Glossy Ghee Sheen Highlights -->
    <line x1="200" y1="75" x2="160" y2="175" stroke="#fef08a" stroke-width="4" opacity="0.8" />
    <line x1="200" y1="75" x2="240" y2="175" stroke="#fde047" stroke-width="3" opacity="0.7" />
  `),

  // ----------------- UTTAPAM -----------------
  'plain-uttapam': baseSVG('Plain Uttapam', 'Thick, fluffy savory fermented rice pancake', `
    <!-- Thick Golden Soft Pancake -->
    <ellipse cx="200" cy="135" rx="100" ry="58" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="133" rx="95" ry="54" fill="#fef3c7" />
    <!-- Porous Soft Texture Grids & Soft Golden Spots -->
    <circle cx="160" cy="120" r="4" fill="#d97706" opacity="0.6" />
    <circle cx="190" cy="115" r="5" fill="#d97706" opacity="0.7" />
    <circle cx="225" cy="120" r="4" fill="#d97706" opacity="0.6" />
    <circle cx="150" cy="140" r="6" fill="#d97706" opacity="0.7" />
    <circle cx="185" cy="145" r="7" fill="#d97706" opacity="0.8" />
    <circle cx="220" cy="140" r="6" fill="#d97706" opacity="0.7" />
    <circle cx="250" cy="135" r="4" fill="#d97706" opacity="0.6" />
    <circle cx="175" cy="160" r="5" fill="#d97706" opacity="0.6" />
    <circle cx="210" cy="160" r="5" fill="#d97706" opacity="0.6" />
  `),

  'onion-uttapam': baseSVG('Onion Uttapam', 'Thick pancake generously studded with sweet red onions', `
    <!-- Thick Pancake Base -->
    <ellipse cx="200" cy="135" rx="100" ry="58" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="133" rx="95" ry="54" fill="#fef3c7" />
    <!-- Abundant Diced Red/Purple Onions Embedded into Batter -->
    <rect x="140" y="115" width="10" height="8" rx="2" fill="#9333ea" />
    <rect x="165" y="110" width="12" height="9" rx="2" fill="#7e22ce" />
    <rect x="195" y="112" width="11" height="8" rx="2" fill="#9333ea" />
    <rect x="225" y="115" width="10" height="8" rx="2" fill="#7e22ce" />
    <rect x="135" y="135" width="12" height="9" rx="2" fill="#7e22ce" />
    <rect x="165" y="132" width="10" height="8" rx="2" fill="#9333ea" />
    <rect x="195" y="135" width="12" height="9" rx="2" fill="#7e22ce" />
    <rect x="225" y="133" width="11" height="8" rx="2" fill="#9333ea" />
    <rect x="250" y="135" width="10" height="8" rx="2" fill="#7e22ce" />
    <rect x="155" y="155" width="11" height="8" rx="2" fill="#9333ea" />
    <rect x="185" y="152" width="10" height="8" rx="2" fill="#7e22ce" />
    <rect x="215" y="155" width="12" height="9" rx="2" fill="#9333ea" />
    <!-- Curry leaves & Green chilies -->
    <circle cx="150" cy="128" r="3" fill="#15803d" /><circle cx="210" cy="125" r="3" fill="#15803d" /><circle cx="175" cy="145" r="3" fill="#15803d" />
  `),

  'tomato-uttapam': baseSVG('Tomato Uttapam', 'Fluffy uttapam studded with ripe juicy diced tomatoes', `
    <!-- Thick Pancake Base -->
    <ellipse cx="200" cy="135" rx="100" ry="58" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="133" rx="95" ry="54" fill="#fef3c7" />
    <!-- Diced Juicy Red Tomatoes -->
    <rect x="145" y="115" width="12" height="10" rx="3" fill="#dc2626" />
    <rect x="180" y="110" width="14" height="11" rx="3" fill="#ef4444" />
    <rect x="220" y="115" width="13" height="10" rx="3" fill="#dc2626" />
    <rect x="140" y="135" width="13" height="10" rx="3" fill="#ef4444" />
    <rect x="175" y="133" width="14" height="11" rx="3" fill="#dc2626" />
    <rect x="215" y="135" width="13" height="10" rx="3" fill="#ef4444" />
    <rect x="245" y="135" width="12" height="10" rx="3" fill="#dc2626" />
    <rect x="160" y="155" width="13" height="10" rx="3" fill="#dc2626" />
    <rect x="195" y="153" width="14" height="11" rx="3" fill="#ef4444" />
    <rect x="230" y="155" width="12" height="10" rx="3" fill="#dc2626" />
    <!-- Fresh green cilantro sprinkles -->
    <circle cx="160" cy="125" r="2.5" fill="#15803d" /><circle cx="200" cy="125" r="2.5" fill="#15803d" /><circle cx="170" cy="148" r="2.5" fill="#15803d" />
  `),

  'vegetable-uttapam': baseSVG('Vegetable Uttapam', 'Loaded with carrots, capsicum, onions & tomatoes', `
    <ellipse cx="200" cy="135" rx="100" ry="58" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="133" rx="95" ry="54" fill="#fef3c7" />
    <!-- Multicolored Vegetable Medley -->
    <!-- Carrots (Orange) -->
    <rect x="145" y="115" width="8" height="6" fill="#f97316" /><rect x="215" y="115" width="8" height="6" fill="#f97316" />
    <rect x="175" y="133" width="8" height="6" fill="#f97316" /><rect x="195" y="155" width="8" height="6" fill="#f97316" />
    <!-- Capsicum (Green) -->
    <rect x="170" y="115" width="9" height="7" fill="#16a34a" /><rect x="140" y="135" width="9" height="7" fill="#16a34a" />
    <rect x="220" y="135" width="9" height="7" fill="#16a34a" /><rect x="165" y="153" width="9" height="7" fill="#16a34a" />
    <!-- Tomatoes (Red) -->
    <rect x="190" y="112" width="10" height="8" rx="2" fill="#ef4444" /><rect x="245" y="135" width="10" height="8" rx="2" fill="#ef4444" />
    <rect x="155" y="145" width="10" height="8" rx="2" fill="#ef4444" /><rect x="225" y="155" width="10" height="8" rx="2" fill="#ef4444" />
    <!-- Onions (Purple) -->
    <rect x="130" y="125" width="8" height="6" fill="#9333ea" /><rect x="200" y="140" width="8" height="6" fill="#9333ea" />
  `),

  'cheese-uttapam': baseSVG('Cheese Uttapam', 'Thick fluffy uttapam with rich melted cheddar cheese', `
    <ellipse cx="200" cy="135" rx="100" ry="58" fill="#b45309" filter="url(#shadow)" />
    <ellipse cx="200" cy="133" rx="95" ry="54" fill="#fef3c7" />
    <!-- Melted Golden Cheese Layer -->
    <ellipse cx="200" cy="135" rx="85" ry="46" fill="#facc15" filter="url(#shadow)" opacity="0.9" />
    <!-- Toasted Cheese Bubbles & Herbs -->
    <ellipse cx="165" cy="125" rx="12" ry="6" fill="#eab308" />
    <ellipse cx="210" cy="120" rx="15" ry="7" fill="#ca8a04" />
    <ellipse cx="180" cy="145" rx="14" ry="7" fill="#ca8a04" />
    <ellipse cx="225" cy="142" rx="12" ry="6" fill="#eab308" />
    <circle cx="150" cy="135" r="2" fill="#15803d" /><circle cx="195" cy="135" r="2" fill="#15803d" /><circle cx="235" cy="135" r="2" fill="#15803d" />
  `),

  // ----------------- VADA -----------------
  'medu-vada': baseSVG('Medu Vada', 'Crispy golden doughnut-shaped lentil fritters with chutney', `
    <!-- Chutney Katori -->
    <circle cx="100" cy="85" r="26" fill="#f8fafc" filter="url(#shadow)" />
    <circle cx="100" cy="85" r="2" fill="#0f172a" /><circle cx="104" cy="82" r="1.5" fill="#0f172a" />
    <!-- Two Golden Doughnut Vadas -->
    <path d="M165 140 m -42, 0 a 42,32 0 1,0 84,0 a 42,32 0 1,0 -84,0 M165 140 m -14, 0 a 14,10 0 1,1 28,0 a 14,10 0 1,1 -28,0" fill="#b45309" filter="url(#shadow)" />
    <path d="M165 138 m -38, 0 a 38,28 0 1,0 76,0 a 38,28 0 1,0 -76,0 M165 138 m -12, 0 a 12,8 0 1,1 24,0 a 12,8 0 1,1 -24,0" fill="#d97706" />

    <path d="M245 140 m -42, 0 a 42,32 0 1,0 84,0 a 42,32 0 1,0 -84,0 M245 140 m -14, 0 a 14,10 0 1,1 28,0 a 14,10 0 1,1 -28,0" fill="#b45309" filter="url(#shadow)" />
    <path d="M245 138 m -38, 0 a 38,28 0 1,0 76,0 a 38,28 0 1,0 -76,0 M245 138 m -12, 0 a 12,8 0 1,1 24,0 a 12,8 0 1,1 -24,0" fill="#d97706" />
    <!-- Crispy Texture Dots -->
    <circle cx="140" cy="140" r="2" fill="#78350f" /><circle cx="185" cy="135" r="2" fill="#78350f" />
    <circle cx="220" cy="140" r="2" fill="#78350f" /><circle cx="265" cy="135" r="2" fill="#78350f" />
  `),

  'sambar-vada': baseSVG('Sambar Vada', 'Crispy medu vadas submerged in hot shallot sambar', `
    <!-- Sambar Bowl -->
    <ellipse cx="200" cy="135" rx="120" ry="68" fill="#c2410c" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="114" ry="63" fill="#ea580c" />
    <!-- Vadas submerged in Sambar -->
    <path d="M160 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M160 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#b45309" filter="url(#shadow)" />
    <path d="M240 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M240 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#b45309" filter="url(#shadow)" />
    <!-- Sambar surface soup & coriander garnish -->
    <ellipse cx="160" cy="137" rx="30" ry="12" fill="#ea580c" opacity="0.6" />
    <circle cx="180" cy="118" r="4" fill="#15803d" /><circle cx="215" cy="125" r="4" fill="#15803d" />
    <rect x="195" y="140" width="8" height="6" rx="2" fill="#fde047" />
  `),

  'rasam-vada': baseSVG('Rasam Vada', 'Vadas soaked in spicy, tangy tomato-pepper rasam', `
    <!-- Rasam Bowl (Reddish-brown tangy broth) -->
    <ellipse cx="200" cy="135" rx="120" ry="68" fill="#991b1b" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="114" ry="63" fill="#dc2626" />
    <!-- Vadas in Rasam -->
    <path d="M160 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M160 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#b45309" filter="url(#shadow)" />
    <path d="M240 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M240 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#b45309" filter="url(#shadow)" />
    <!-- Peppercorns & Coriander in Rasam -->
    <circle cx="185" cy="120" r="3" fill="#0f172a" /><circle cx="215" cy="125" r="3" fill="#0f172a" />
    <circle cx="170" cy="145" r="3" fill="#15803d" /><circle cx="225" cy="140" r="3" fill="#15803d" />
  `),

  'curd-vada': baseSVG('Curd Vada', 'Soft vadas drenched in thick creamy yogurt & boondi', `
    <!-- Creamy Yogurt Base -->
    <ellipse cx="200" cy="135" rx="120" ry="68" fill="#e2e8f0" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="114" ry="63" fill="#f8fafc" />
    <!-- Two Vadas coated in Curd -->
    <path d="M160 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M160 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#f1f5f9" filter="url(#shadow)" />
    <path d="M240 135 m -34, 0 a 34,24 0 1,0 68,0 a 34,24 0 1,0 -68,0 M240 135 m -11, 0 a 11,8 0 1,1 22,0 a 11,8 0 1,1 -22,0" fill="#f1f5f9" filter="url(#shadow)" />
    <!-- Golden Boondi & Mustard Tempering -->
    <circle cx="140" cy="125" r="3.5" fill="#f59e0b" /><circle cx="155" cy="120" r="3" fill="#f59e0b" />
    <circle cx="235" cy="120" r="3.5" fill="#f59e0b" /><circle cx="250" cy="125" r="3" fill="#f59e0b" />
    <circle cx="195" cy="135" r="3.5" fill="#f59e0b" /><circle cx="205" cy="130" r="3.5" fill="#f59e0b" />
    <circle cx="165" cy="140" r="1.5" fill="#0f172a" /><circle cx="230" cy="140" r="1.5" fill="#0f172a" />
    <circle cx="180" cy="145" r="2" fill="#ef4444" />
  `),

  'masala-vada': baseSVG('Masala Vada', 'Crunchy coarse chana dal patties with fennel & onions', `
    <!-- Two Coarse Crunchy Chana Dal Patties -->
    <ellipse cx="160" cy="138" rx="42" ry="32" fill="#78350f" filter="url(#shadow)" />
    <ellipse cx="160" cy="135" rx="38" ry="28" fill="#b45309" />
    <!-- Visible Dal Chunks & Curry Leaves -->
    <circle cx="145" cy="125" r="4" fill="#f59e0b" /><circle cx="165" cy="122" r="4.5" fill="#f59e0b" /><circle cx="178" cy="130" r="4" fill="#f59e0b" />
    <circle cx="140" cy="142" r="4" fill="#f59e0b" /><circle cx="160" cy="140" r="4.5" fill="#f59e0b" /><circle cx="175" cy="145" r="4" fill="#f59e0b" />
    <path d="M150 135 L155 130" stroke="#15803d" stroke-width="2.5" />

    <ellipse cx="240" cy="138" rx="42" ry="32" fill="#78350f" filter="url(#shadow)" />
    <ellipse cx="240" cy="135" rx="38" ry="28" fill="#b45309" />
    <circle cx="225" cy="125" r="4" fill="#f59e0b" /><circle cx="245" cy="122" r="4.5" fill="#f59e0b" /><circle cx="258" cy="130" r="4" fill="#f59e0b" />
    <circle cx="220" cy="142" r="4" fill="#f59e0b" /><circle cx="240" cy="140" r="4.5" fill="#f59e0b" />
  `),

  // ----------------- RICE & MEALS -----------------
  'lemon-rice': baseSVG('Lemon Rice', 'Bright yellow rice with roasted peanuts & curry leaves', `
    <!-- Yellow Rice Mound -->
    <ellipse cx="200" cy="135" rx="110" ry="60" fill="#ca8a04" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="105" ry="55" fill="#facc15" />
    <!-- Crunchy Roasted Peanuts (Brown ovals) -->
    <ellipse cx="150" cy="120" rx="7" ry="5" fill="#78350f" />
    <ellipse cx="185" cy="115" rx="7" ry="5" fill="#78350f" />
    <ellipse cx="225" cy="120" rx="7" ry="5" fill="#78350f" />
    <ellipse cx="165" cy="140" rx="7" ry="5" fill="#78350f" />
    <ellipse cx="205" cy="142" rx="7" ry="5" fill="#78350f" />
    <ellipse cx="245" cy="138" rx="7" ry="5" fill="#78350f" />
    <!-- Curry leaves & mustard seeds -->
    <path d="M140 135 Q148 130 145 140" stroke="#15803d" stroke-width="3" fill="none" />
    <path d="M190 130 Q200 125 195 135" stroke="#15803d" stroke-width="3" fill="none" />
    <circle cx="170" cy="128" r="1.5" fill="#0f172a" /><circle cx="215" cy="132" r="1.5" fill="#0f172a" />
  `),

  'tamarind-rice': baseSVG('Tamarind Rice', 'Tangy temple-style Puliyodarai rice with peanuts', `
    <!-- Dark Tamarind Rice Mound -->
    <ellipse cx="200" cy="135" rx="110" ry="60" fill="#78350f" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="105" ry="55" fill="#92400e" />
    <!-- Roasted Peanuts -->
    <ellipse cx="155" cy="120" rx="7" ry="5" fill="#d97706" />
    <ellipse cx="190" cy="115" rx="7" ry="5" fill="#d97706" />
    <ellipse cx="230" cy="120" rx="7" ry="5" fill="#d97706" />
    <ellipse cx="170" cy="140" rx="7" ry="5" fill="#d97706" />
    <ellipse cx="210" cy="142" rx="7" ry="5" fill="#d97706" />
    <!-- Dried Red Chilies -->
    <path d="M175 125 Q185 122 195 126" stroke="#b91c1c" stroke-width="3.5" fill="none" />
    <circle cx="160" cy="130" r="1.5" fill="#0f172a" /><circle cx="220" cy="135" r="1.5" fill="#0f172a" />
  `),

  'curd-rice': baseSVG('Curd Rice', 'Creamy yogurt rice with pomegranate & mustard tempering', `
    <!-- Creamy White Curd Rice Mound -->
    <ellipse cx="200" cy="135" rx="110" ry="60" fill="#cbd5e1" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="105" ry="55" fill="#f8fafc" />
    <!-- Bright Ruby Pomegranate Seeds -->
    <circle cx="150" cy="120" r="4.5" fill="#dc2626" />
    <circle cx="175" cy="115" r="4" fill="#b91c1c" />
    <circle cx="205" cy="118" r="4.5" fill="#dc2626" />
    <circle cx="235" cy="122" r="4" fill="#b91c1c" />
    <circle cx="160" cy="138" r="4.5" fill="#dc2626" />
    <circle cx="190" cy="140" r="4.5" fill="#dc2626" />
    <circle cx="220" cy="138" r="4" fill="#b91c1c" />
    <circle cx="245" cy="142" r="4" fill="#dc2626" />
    <!-- Mustard seeds & Curry leaves -->
    <circle cx="168" cy="128" r="1.5" fill="#0f172a" /><circle cx="212" cy="128" r="1.5" fill="#0f172a" />
    <path d="M180 132 Q188 128 185 138" stroke="#15803d" stroke-width="2.5" fill="none" />
  `),

  'coconut-rice': baseSVG('Coconut Rice', 'Aromatic rice with grated coconut, cashews & curry leaves', `
    <!-- White Rice with Coconut -->
    <ellipse cx="200" cy="135" rx="110" ry="60" fill="#cbd5e1" filter="url(#shadow)" />
    <ellipse cx="200" cy="132" rx="105" ry="55" fill="#ffffff" />
    <!-- Golden Fried Cashews -->
    <path d="M155 120 C150 115 165 115 168 122 C170 128 160 130 155 120" fill="#d97706" />
    <path d="M215 120 C210 115 225 115 228 122 C230 128 220 130 215 120" fill="#d97706" />
    <path d="M185 140 C180 135 195 135 198 142 C200 148 190 150 185 140" fill="#d97706" />
    <!-- Dried Red Chilies & Curry Leaves -->
    <path d="M140 135 Q150 130 160 135" stroke="#dc2626" stroke-width="3" fill="none" />
    <path d="M220 138 Q230 133 240 138" stroke="#15803d" stroke-width="2.5" fill="none" />
  `),

  'south-indian-mini-meals': baseSVG('South Indian Mini Meals', 'Complete thali: rice, sambar, rasam, kootu, poriyal, curd & appalam', `
    <!-- Thali Plate Outline -->
    <circle cx="200" cy="130" r="85" fill="#94a3b8" filter="url(#shadow)" />
    <circle cx="200" cy="130" r="80" fill="#e2e8f0" />
    <!-- Central Steamed Rice Mound -->
    <circle cx="200" cy="130" r="32" fill="#ffffff" filter="url(#shadow)" />
    <!-- Surrounding Katoris (Bowls) -->
    <!-- Sambar -->
    <circle cx="160" cy="78" r="16" fill="#ea580c" />
    <!-- Rasam -->
    <circle cx="200" cy="70" r="16" fill="#dc2626" />
    <!-- Kootu -->
    <circle cx="240" cy="78" r="16" fill="#ca8a04" />
    <!-- Poriyal -->
    <circle cx="260" cy="115" r="16" fill="#15803d" />
    <!-- Curd -->
    <circle cx="255" cy="155" r="16" fill="#f8fafc" />
    <!-- Crispy Appalam (Papad) -->
    <circle cx="145" cy="150" r="18" fill="#facc15" filter="url(#shadow)" opacity="0.9" />
  `),

  // ----------------- BEVERAGES -----------------
  'filter-coffee': baseSVG('Filter Coffee', 'Traditional chicory coffee in brass/steel dabarah & tumbler', `
    <!-- Stainless Steel / Brass Dabarah (Bottom Bowl) -->
    <ellipse cx="200" cy="155" rx="60" ry="25" fill="#94a3b8" filter="url(#shadow)" />
    <ellipse cx="200" cy="152" rx="56" ry="22" fill="#cbd5e1" />
    <!-- Tumbler (Cup inside) -->
    <path d="M175 150 L180 90 L220 90 L225 150 Z" fill="#94a3b8" filter="url(#shadow)" />
    <path d="M177 148 L182 92 L218 92 L223 148 Z" fill="#e2e8f0" />
    <!-- Rich Frothy Coffee Top -->
    <ellipse cx="200" cy="92" rx="18" ry="8" fill="#78350f" />
    <ellipse cx="200" cy="90" rx="16" ry="6" fill="#fde68a" />
    <!-- Steam Lines -->
    <path d="M192 75 Q188 65 194 55" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.8" />
    <path d="M200 78 Q205 68 198 58" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.9" />
    <path d="M208 75 Q212 65 206 55" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.8" />
  `, '#fef3c7', '#fed7aa'),

  'masala-tea': baseSVG('Masala Tea', 'Steaming black tea brewed with fresh cardamom, ginger & milk', `
    <!-- Saucer -->
    <ellipse cx="200" cy="160" rx="60" ry="20" fill="#cbd5e1" filter="url(#shadow)" />
    <!-- Chai Glass / Cup -->
    <path d="M170 155 L175 95 L225 95 L230 155 Z" fill="#ffffff" filter="url(#shadow)" />
    <!-- Handle -->
    <path d="M228 105 C245 105 245 135 228 140" stroke="#ffffff" stroke-width="6" fill="none" />
    <!-- Warm Spiced Chai Liquid -->
    <ellipse cx="200" cy="96" rx="22" ry="9" fill="#d97706" />
    <!-- Rising Steam -->
    <path d="M195 80 Q190 68 198 58" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.8" />
    <path d="M205 80 Q212 68 204 58" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.8" />
  `, '#ffedd5', '#fed7aa'),

  'buttermilk': baseSVG('Buttermilk (Neer Mor)', 'Chilled spiced churned yogurt with ginger & cilantro', `
    <!-- Tall Glass -->
    <path d="M175 170 L180 80 L220 80 L225 170 Z" fill="rgba(255, 255, 255, 0.4)" stroke="#cbd5e1" stroke-width="3" filter="url(#shadow)" />
    <!-- Chilled Buttermilk Fluid -->
    <path d="M177 168 L181 85 L219 85 L223 168 Z" fill="#f8fafc" />
    <!-- Mustard seeds & Cilantro floating -->
    <circle cx="192" cy="90" r="2" fill="#0f172a" /><circle cx="208" cy="92" r="2" fill="#0f172a" />
    <circle cx="200" cy="88" r="3" fill="#15803d" /><circle cx="212" cy="96" r="3" fill="#15803d" />
    <!-- Ice cubes in glass -->
    <rect x="188" y="110" width="16" height="16" rx="3" fill="#e0f2fe" opacity="0.8" />
    <rect x="195" y="132" width="16" height="16" rx="3" fill="#e0f2fe" opacity="0.8" />
  `, '#f0fdf4', '#bbf7d0'),

  'fresh-lime-soda': baseSVG('Fresh Lime Soda', 'Chilled sparkling soda with fresh lime & ice', `
    <!-- Tall Glass -->
    <path d="M175 170 L180 80 L220 80 L225 170 Z" fill="rgba(255, 255, 255, 0.3)" stroke="#94a3b8" stroke-width="3" filter="url(#shadow)" />
    <path d="M177 168 L181 85 L219 85 L223 168 Z" fill="#fef9c3" opacity="0.5" />
    <!-- Ice Cubes -->
    <rect x="190" y="105" width="18" height="18" rx="4" fill="#e0f2fe" opacity="0.85" />
    <rect x="192" y="130" width="18" height="18" rx="4" fill="#e0f2fe" opacity="0.85" />
    <!-- Fizz Bubbles -->
    <circle cx="185" cy="140" r="2.5" fill="#ffffff" /><circle cx="215" cy="145" r="2.5" fill="#ffffff" />
    <circle cx="188" cy="100" r="2" fill="#ffffff" /><circle cx="212" cy="102" r="2" fill="#ffffff" />
    <!-- Lime Wheel Slice on rim -->
    <circle cx="180" cy="80" r="18" fill="#84cc16" filter="url(#shadow)" />
    <circle cx="180" cy="80" r="14" fill="#bef264" />
  `, '#ecfdf5', '#a7f3d0'),

  'rose-milk': baseSVG('Rose Milk', 'Sweet chilled pastel pink milk with fragrant rose & sabja', `
    <!-- Tall Glass -->
    <path d="M175 170 L180 80 L220 80 L225 170 Z" fill="rgba(255, 255, 255, 0.4)" stroke="#cbd5e1" stroke-width="3" filter="url(#shadow)" />
    <!-- Chilled Pastel Pink Rose Milk Liquid -->
    <path d="M177 168 L181 85 L219 85 L223 168 Z" fill="#f43f5e" opacity="0.75" />
    <ellipse cx="200" cy="85" rx="19" ry="7" fill="#fb7185" />
    <!-- Black Sabja / Basil Seeds Floating -->
    <circle cx="190" cy="92" r="2.5" fill="#0f172a" /><circle cx="202" cy="90" r="2.5" fill="#0f172a" />
    <circle cx="212" cy="94" r="2.5" fill="#0f172a" /><circle cx="188" cy="115" r="2.5" fill="#0f172a" />
    <circle cx="206" cy="120" r="2.5" fill="#0f172a" /><circle cx="195" cy="145" r="2.5" fill="#0f172a" />
    <!-- Ice Cube -->
    <rect x="190" y="100" width="18" height="18" rx="4" fill="#ffffff" opacity="0.7" />
  `, '#fff1f2', '#fecdd3')
};

for (const [slug, svgContent] of Object.entries(dishes)) {
  fs.writeFileSync(path.join(outDir, `${slug}.svg`), svgContent.trim());
}

console.log(`Generated all ${Object.keys(dishes).length} dish SVGs in ${outDir}`);
