/* Made-up entries and drawings, shown to website editors who are not the journal's owner.
   Never put real entries, names or photos in this file or anywhere in this repository. */
const scene = (alt, body) => ({ alt, svg: `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${body}</svg>` });
const tree = (x, y, s, c) => `<path d="M${x} ${y - 120 * s}L${x + 42 * s} ${y}H${x - 42 * s}Z" fill="${c}"/><path d="M${x - 4 * s} ${y}h${8 * s}v${18 * s}h${-8 * s}z" fill="#4b3f33"/>`;

const scenes = {
  night: scene('Drawing of a moon through a bedroom window', `<path fill="#12352b" d="M0 0h400v300H0z"/><path fill="#1f5747" d="M110 40h180v190H110z"/><circle cx="235" cy="95" r="26" fill="#f3e3b0"/><circle cx="246" cy="88" r="23" fill="#1f5747"/><g fill="#d9efe4"><circle cx="145" cy="75" r="2.5"/><circle cx="170" cy="120" r="2"/><circle cx="260" cy="150" r="2.5"/><circle cx="135" cy="165" r="2"/></g><path d="M110 40h180v190H110zM200 40v190M110 135h180" fill="none" stroke="#e8efe9" stroke-width="8"/><path fill="#e8efe9" d="M95 226h210v14H95z"/><path fill="#2f7a63" d="M40 20h52c10 90-6 170-14 230H40zM360 20h-52c-10 90 6 170 14 230h38z"/>`),
  pram: scene('Drawing of a pram on a snowy path between pine trees', `<path fill="#cfe0da" d="M0 0h400v300H0z"/><path fill="#b4cdc3" d="M0 170c70-50 130-20 200-45s140-10 200 25v150H0z"/>${tree(60, 215, 1.2, '#2f7a63')}${tree(120, 205, 0.8, '#4c937c')}${tree(345, 220, 1.35, '#0a5c46')}${tree(290, 200, 0.75, '#4c937c')}<path fill="#fff" d="M0 215c120-22 260-14 400 2v83H0z"/><path d="M150 178h110c0 38-22 58-55 58s-55-20-55-58z" fill="#d49a3a"/><path d="M205 178v-54c-32 0-55 22-55 54z" fill="#b97f22"/><path d="M260 178l26-26" stroke="#33413b" stroke-width="7" stroke-linecap="round"/><path d="M172 232l-6 20M238 232l6 20" stroke="#33413b" stroke-width="5"/><g fill="none" stroke="#33413b" stroke-width="6"><circle cx="164" cy="258" r="14"/><circle cx="246" cy="258" r="14"/></g>`),
  socks: scene('Drawing of three tiny socks on a drying line', `<path fill="#e9eee6" d="M0 0h400v300H0z"/><path d="M0 74q200 36 400 0" fill="none" stroke="#6d7d75" stroke-width="4"/>${[[85, 86, '#0a5c46'], [185, 91, '#d49a3a'], [285, 87, '#4c7fa0']].map(([x, y, c]) => `<path d="M${x} ${y}h42v66l30 20c16 12 6 34-14 30l-46-14c-8-3-12-8-12-18z" fill="${c}"/><path d="M${x} ${y + 12}h42" stroke="#fff" stroke-width="7" opacity=".75"/><path d="M${x + 16} ${y - 12}h10v26h-10z" fill="#b9a37c"/>`).join('')}`),
  mug: scene('Drawing of a mug of coffee beside an open book', `<path fill="#dfe8e2" d="M0 0h400v300H0z"/><path fill="#b98d5a" d="M0 200h400v100H0z"/><path d="M80 118h92v78c0 16-12 26-28 26h-36c-16 0-28-10-28-26z" fill="#0a5c46"/><path d="M172 138h14c30 0 30 48 0 48h-14" fill="none" stroke="#0a5c46" stroke-width="12"/><path d="M108 98c-12-16 12-22 0-42M140 98c-12-16 12-22 0-42" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M220 226c22-14 46-14 68 0 22-14 46-14 68 0v-40c-22-14-46-14-68 0-22-14-46-14-68 0z" fill="#fff" stroke="#51625a" stroke-width="3"/><path d="M288 186v40" stroke="#51625a" stroke-width="3"/>`),
  rain: scene('Drawing of a plant on a windowsill on a rainy day', `<path fill="#8fb0b4" d="M0 0h400v300H0z"/><path d="M60 20l-12 34M120 60l-12 34M190 16l-12 34M250 80l-12 34M320 30l-12 34M370 100l-12 34M90 130l-12 34M300 150l-12 34M40 180l-12 34" stroke="#dcebec" stroke-width="4" stroke-linecap="round"/><path d="M200 0v240" stroke="#f1f5f2" stroke-width="10"/><path fill="#f1f5f2" d="M0 236h400v64H0z"/><path d="M112 186h72l-10 58h-52z" fill="#c98a2d"/><path d="M148 190c-4-50-40-60-56-62 0 34 22 58 56 62zM148 190c0-60 28-80 58-84 4 44-22 78-58 84zM148 190c-14-40-8-78 4-100 18 28 14 72-4 100z" fill="#0a5c46"/>`),
  fjord: scene('Drawing of a fjord with a small red cabin', `<path fill="#f0dfb4" d="M0 0h400v300H0z"/><circle cx="270" cy="92" r="30" fill="#fff6dc"/><path d="M0 170L90 70l70 80 60-60 180 90v30H0z" fill="#6f9c8c"/><path d="M0 190l70-50 90 45H0z" fill="#2f7a63"/><path fill="#5b8fa0" d="M0 184h400v116H0z"/><path d="M200 210h130M150 236h90M240 262h110" stroke="#f0dfb4" stroke-width="5" stroke-linecap="round" opacity=".8"/><path d="M52 150h50v36H52z" fill="#a33b2a"/><path d="M44 152l33-26 33 26z" fill="#33413b"/><path d="M70 162h14v14H70z" fill="#fff1c4"/>`),
  toy: scene('Drawing of a stuffed bear on a blanket', `<path fill="#dfe9e4" d="M0 0h400v300H0z"/><path fill="#8fb7a6" d="M0 214h400v86H0z"/><path d="M0 240h400M0 268h400" stroke="#fff" stroke-width="5" opacity=".45"/><g fill="#a9743c"><circle cx="164" cy="82" r="20"/><circle cx="236" cy="82" r="20"/><circle cx="200" cy="114" r="50"/><ellipse cx="200" cy="198" rx="56" ry="52"/><ellipse cx="142" cy="186" rx="17" ry="32" transform="rotate(24 142 186)"/><ellipse cx="258" cy="186" rx="17" ry="32" transform="rotate(-24 258 186)"/><circle cx="160" cy="240" r="23"/><circle cx="240" cy="240" r="23"/></g><g fill="#e6cfa4"><ellipse cx="200" cy="130" rx="23" ry="18"/><ellipse cx="200" cy="204" rx="32" ry="32"/><circle cx="160" cy="241" r="11"/><circle cx="240" cy="241" r="11"/></g><g fill="#33413b"><circle cx="182" cy="106" r="5"/><circle cx="218" cy="106" r="5"/><ellipse cx="200" cy="122" rx="8" ry="6"/></g><path d="M200 128v8" stroke="#33413b" stroke-width="3"/>`),
  mobile: scene('Drawing of a hanging mobile with stars and a whale', `<path fill="#18463a" d="M0 0h400v300H0z"/><path d="M200 0v60M90 60h220M90 60v70M200 60v100M310 60v52" stroke="#cfe8dc" stroke-width="5" stroke-linecap="round"/><path d="M90 128l9 20 22 2-17 14 6 22-20-12-20 12 6-22-17-14 22-2zM310 110l9 20 22 2-17 14 6 22-20-12-20 12 6-22-17-14 22-2z" fill="#f0cf7a"/><path d="M140 200c0-32 28-44 58-44 32 0 48 18 54 36 8-2 14-10 14-20 10 8 12 34-8 42-10 18-30 24-56 24-38 0-62-12-62-38z" fill="#7fb0c4"/><circle cx="164" cy="196" r="4.5" fill="#18463a"/>`),
  books: scene('Drawing of picture books with a wooden rattle on top', `<path fill="#e4ebe2" d="M0 0h400v300H0z"/><path fill="#c9b189" d="M0 236h400v64H0z"/><path d="M92 200h220v38H92z" fill="#0a5c46"/><path d="M110 164h190v36H110z" fill="#d49a3a"/><path d="M100 130h176v34H100z" fill="#4c7fa0"/><path d="M100 212h204M118 176h174M108 142h160" stroke="#fff" stroke-width="4" opacity=".6"/><path d="M196 122l54-36" stroke="#9a7440" stroke-width="11" stroke-linecap="round"/><circle cx="184" cy="106" r="24" fill="none" stroke="#9a7440" stroke-width="10"/><circle cx="184" cy="82" r="8" fill="#a33b2a"/>`),
};

/* `ago` is days before today, so the demo always looks current. */
const days = [
  { ago: 1, secs: 48, title: 'Two loads of washing, one sock short', photos: ['socks'],
    text: 'I did two loads of washing before lunch, which felt like a victory. One tiny sock is missing and I have looked everywhere, including inside the washing machine with a torch.\n\nThe baby slept through all of it on my shoulder. I ate lunch standing up, with one hand.',
    said: 'Okay so um, today I did two loads of washing before lunch, which, honestly, that felt like a victory. And one of the tiny socks is missing, I looked everywhere, I even looked in the machine with a torch. The baby slept through all of it on my shoulder. And, um, I had lunch standing up, one hand.' },
  { ago: 2, secs: 73, title: 'A laugh, a real one', first: 'First laugh', photos: ['books', 'toy'],
    text: 'I was reading the duck book for the third time, and when I got to the quack there was a laugh. Not a hiccup, not a smile with noise. A laugh.\n\nI did the quack about forty more times. It worked for eleven of them.',
    said: 'So I have to tell this one straight away. I was reading the duck book, third time, and I did the quack and there was a laugh. Not a hiccup. Not, like, a smile with noise. A laugh. So I did the quack, I think, forty more times. It worked for eleven of them. I counted.' },
  { ago: 3, secs: 31, title: 'Slow and grey', photos: ['rain'],
    text: 'It rained all day and we stayed in. I watered the plant and that was the whole list. I am tired today, but it was a kind day.',
    said: 'It rained all day. We stayed in. I watered the plant and, yeah, that was the whole list. I\'m tired today. But it was a kind day.' },
  { ago: 5, secs: 64, title: 'Coffee that was still hot', photos: ['mug'],
    text: 'A friend came by and held the baby while I drank a whole cup of coffee, hot, sitting down. We talked about work for ten minutes and I noticed I missed it a little. Then I noticed I did not want to go back yet. Both were true.',
    said: 'A friend came by and she held the baby and I drank a whole cup of coffee. Hot. Sitting down. And we talked about work for, like, ten minutes, and I noticed I missed it, a little. And then I noticed I don\'t want to go back yet. So both, both were true.' },
  { ago: 6, secs: 22, title: 'Up at three', photos: ['night'],
    text: 'It is ten past three and we are both awake. The moon is very bright. I want to remember how quiet it is.',
    said: 'It\'s ten past three. We\'re both awake. The moon is really bright. I just want to remember how quiet it is.' },
  { ago: 7, secs: 57, title: 'The pram and the hill', checked: true, first: 'First walk in the snow', photos: ['pram'],
    text: 'We went out in the snow for the first time. The pram does not like hills and neither do I at the moment, so we went round the lower path twice instead.\n\nRed cheeks, two hours of sleep afterwards.',
    said: 'We went out in the snow, first time. And the pram does not like hills, and, um, neither do I right now, so we just did the lower path, twice. Red cheeks. And then two hours of sleep after. Two hours!' },
  { ago: 10, secs: 39, title: 'Everyone wanted a turn', checked: true,
    text: 'The family called and the phone went round the whole table. Everybody waved. The baby looked at the lamp the entire time.',
    said: 'The family called, and the phone went round the whole table, and everybody waved. And the baby just looked at the lamp. The entire time.' },
  { ago: 12, secs: 81, title: 'Down by the water', checked: true, photos: ['fjord', 'pram'],
    text: 'The sun came out for an hour and we went down to the water. I told the baby the names of everything I could see. Boat. Cabin. Gull. It took a while, because I kept looking up the birds.\n\nI felt like myself today.',
    said: 'The sun came out, for like an hour, so we went down to the water. I was telling the baby the names of everything. Boat. Cabin. Gull. It took a while because I kept looking up the birds. And, um. I felt like myself today.' },
  { ago: 13, secs: 26, title: 'Five whole hours', checked: true, first: 'First five hours of sleep', photos: ['mobile'],
    text: 'Five hours in one go. I woke up in a panic and then realised everything was fine. Writing it down so I believe it later.',
    said: 'Five hours. In one go. I woke up in a panic and then, no, everything was fine. I\'m saying this so I believe it later.' },
  { ago: 15, secs: 44, title: 'Books on the floor', checked: true, photos: ['books'],
    text: 'We lay on the floor and looked at books upside down. The one with the black and white shapes is the favourite. I fell asleep before the baby did.',
    said: 'We were lying on the floor and we looked at the books upside down. The black and white one, that\'s the favourite. I fell asleep before the baby did.' },
  { ago: 17, secs: 35, title: 'A list I actually finished', checked: true,
    text: 'Three things on the list: call the doctor, buy nappies, wash my hair. All three done by four in the afternoon.',
    said: 'Three things on the list. Call the doctor, buy nappies, wash my hair. All three. Done. By four.' },
  { ago: 20, secs: 52, title: 'Soup from next door', checked: true, photos: ['mug'],
    text: 'Our neighbour left soup outside the door with a note that said no need to return the pot quickly. I cried a little, in a good way.',
    said: 'So the neighbour left soup outside the door, with a note, and it said, no need to return the pot quickly. And I cried a little. In a good way.' },
  { ago: 23, secs: 29, title: 'Holding on', checked: true, first: 'First time holding my finger on purpose', photos: ['toy'],
    text: 'Reached out, took my finger and held on. On purpose this time, I am sure of it.',
    said: 'Reached out and took my finger and held on. On purpose this time. I\'m sure of it.' },
  { ago: 26, secs: 61, title: 'Starting this', checked: true, photos: ['rain'],
    text: 'I do not have time to write, so I am going to talk instead. One minute a day. That is the whole plan.',
    said: 'Okay, so I don\'t have time to write. So I\'m going to talk instead. One minute a day. That\'s, that\'s the whole plan.' },
];

/* Pictures that belong in the section for her son. */
const his = new Set(['toy', 'mobile', 'pram', 'socks']);
/* `in` is days from today, `done` is days ago. */
const goals = [
  { text: 'Print the first photo book', in: -2 },
  { text: 'Walk for twenty minutes, three days in a row', in: 5 },
  { text: 'Read one whole novel', in: 24 },
  { text: 'Book the health check', in: -9, done: 11 },
];

export const sample = {
  days: days.map(n => ({ ...n, photos: (n.photos || []).map(p => ({ ...scenes[p], his: his.has(p) })) })),
  goals,
  him: { name: '', ago: 100 },
};
