// Website chat assistant. Answers common questions from the site's own data (packages, courses, contact
// details, terms). No outside service, no stored conversations: each question is answered on its own.
const { all } = require('./db');
const lib = require('./lib');
const courses = require('./courses');

const INTENTS = [
  { id: 'greet', words: [/\b(hi|hello|hey|howdy|good (morning|afternoon|evening))\b/] },
  { id: 'team', words: [/\b(team|staff|employees?|institutions?|organi[sz]ations?|schools?|churches|companies|group)\b.*\b(train|course|workshop|learn)/, /\b(train|course|workshop)\w*\b.*\b(team|staff|employees?|institutions?|organi[sz]ations?|group)\b/, /team training|corporate training|in-?house/, /zaf|zambia police|army|\bzns\b|security wings?/] },
  { id: 'courses', words: [/\bcourses?\b/, /\bclass(es)?\b/, /\blearn\b/, /\btrain(ing)?\b/, /\bworkshops?\b/, /\blessons?\b/, /\bstudents?\b/, /\benrol/] },
  { id: 'certificate', words: [/certificate/, /accredit/, /\bteveta\b/, /\bzaqa\b/] },
  { id: 'packages', words: [/\bpackages?\b/, /\bpric(e|es|ing)\b/, /how much/, /\bcost\b/, /\brates?\b/, /\bcheap/, /\bafford/] },
  { id: 'quote', words: [/\bquote\b/, /\bestimate\b/, /\bbudget\b/, /get started/, /start a project/, /\bhire\b/, /\border\b/] },
  { id: 'ict', words: [/\bit support\b/, /\bnetwork(ing|s)?\b/, /\bserver/, /microsoft 365|office 365|\bm365\b/, /\bbackups?\b/, /\bcyber/, /troubleshoot/, /computer (repair|fix|maintenance|servicing)/, /wi-?fi/, /\bsecurity\b/, /\bict\b/, /\bhelp desk\b/, /\bemail (setup|migration)/] },
  { id: 'logo', words: [/\blogos?\b/, /brand(ing)? identity/, /\bbrand(ing)?\b/, /\bletterhead/, /business cards?/] },
  { id: 'website', words: [/\bwebsites?\b/, /\bweb\b/, /\bwebsite design\b/, /\bdomain\b/, /\bhosting\b/, /online store|e-?commerce|\bapps?\b/, /\bussd\b/, /\bsoftware\b/, /\bapi\b/, /\bdatabase/, /mobile app/, /\bsystem\b/] },
  { id: 'social', words: [/social media/, /\bfacebook\b/, /\binstagram\b/, /\btiktok\b/, /\bseo\b/, /\bads?\b/, /advertis/, /marketing/, /google ads/] },
  { id: 'print', words: [/\bprint(ing)?\b/, /t-?shirts?/, /\bbanners?\b/, /\bflyers?\b/, /\bstickers?\b/, /signage|\bsigns?\b/, /vehicle|wrap/, /\bid cards?\b/, /embroider/] },
  { id: 'registration', words: [/\bpacra\b/, /\bzra\b/, /\bzppa\b/, /register (a |my )?(company|business)/, /company registration/, /\btax\b/, /compliance/, /\bnapsa\b/, /\bzicta\b/, /tender/, /supplier registration/] },
  { id: 'payment', words: [/\bpay(ment|ments)?\b/, /deposit/, /mobile money|\bmtn\b|airtel|zamtel/, /\binvoice\b/, /\bbank\b/] },
  { id: 'timeline', words: [/how long/, /turnaround/, /deliver/, /\bdays?\b/, /\bweeks?\b/, /\bdeadline\b/, /\bfast\b/, /\burgent/] },
  { id: 'hours', words: [/\bopen(ing)?\b/, /\bhours?\b/, /\bclos(e|ed|ing)\b/, /what time/, /24\/?7/, /\b(sunday|saturday|monday|weekends?)\b/, /working hours/] },
  { id: 'contact', words: [/\bcontact\b/, /\bphone\b/, /\bcall\b/, /\bemail\b/, /whats-?app/, /\breach\b/, /\bnumber\b/, /\btalk to\b/, /human|agent|person|someone|speak to/] },
  { id: 'location', words: [/\bwhere\b/, /\baddress\b/, /\blocation\b/, /\boffice\b/, /\bvisit\b/, /\blusaka\b/, /copperbelt|mpongwe|cairo road/] },
  { id: 'thanks', words: [/\bthanks?\b/, /thank you/, /\bbye\b/, /\bgreat\b/, /\bcool\b/, /\bok(ay)?\b/] },
];

const HOURS = 'Printing and other physical work: Monday to Saturday, 08:00 to 17:00.\nGraphic design and digital work: 24/7. Send your request any time and we will start on it.';

const CHIPS = ['Packages and prices', 'Short courses', 'Team training', 'Get a quote', 'Contact us'];

function pick(question) {
  const q = ` ${String(question).toLowerCase().replace(/[^a-z0-9+\-/' ]/g, ' ')} `;
  let best = null;
  for (const intent of INTENTS) {
    const score = intent.words.reduce((n, re) => n + (re.test(q) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { id: intent.id, score };
  }
  return best ? best.id : null;
}

function reply(question, settings = {}) {
  const wa = String(settings.whatsapp || '').replace(/\D/g, '');
  const contactLinks = [
    ...(wa ? [{ label: 'Chat on WhatsApp', href: `https://wa.me/${wa}` }] : []),
    { label: 'Contact page', href: '/contact' },
  ];
  const id = pick(question);

  switch (id) {
    case 'greet':
      return { text: 'Hello! I can help with our services, prices, courses and how to get started. What would you like to know?', links: [], chips: CHIPS };
    case 'packages': {
      const list = all('SELECT name, price FROM packages WHERE published = 1 ORDER BY price');
      const lines = list.map((p) => `${p.name}: from ${lib.moneyShort(p.price)}`).join('\n');
      return { text: `Our packages start at ${list.length ? lib.moneyShort(list[0].price) : 'K1,500'}.\n${lines}\nFinal prices depend on your project.`, links: [{ label: 'See all packages', href: '/packages' }, { label: 'Instant quote', href: '/quote' }], chips: ['Get a quote', 'How do I pay?', 'Contact us'] };
    }
    case 'quote':
      return { text: 'The quickest way is our instant quote estimator: tick what you need and see a starting price. You can also send a full request and we will confirm the final quote.', links: [{ label: 'Instant quote', href: '/quote' }, { label: 'Apply for a service', href: '/apply' }], chips: ['Packages and prices', 'Contact us'] };
    case 'logo':
      return { text: 'Yes, we design logos and complete brand identities: logo, colours, fonts, business cards, letterheads and brand guidelines. Our packages start from K1,500.', links: [{ label: 'Packages', href: '/packages' }, { label: 'See our work', href: '/projects' }], chips: ['Packages and prices', 'Get a quote'] };
    case 'ict':
      return { text: 'Our TechWorks team does computer troubleshooting and servicing, network and server setup, Microsoft 365 and email, backups, IT infrastructure and security assessments, and remote support.', links: [{ label: 'ICT & technical support', href: '/services/ict-technical-support' }, { label: 'Apply for support', href: '/apply?service=ict-technical-support' }], chips: ['Short courses', 'Get a quote', 'Contact us'] };
    case 'website':
      return { text: 'Digital Studio builds websites, online stores, web and mobile apps, USSD applications and custom business systems, with domain, hosting and support. Typical websites take 1 to 4 weeks.', links: [{ label: 'Websites we have built', href: '/projects?category=Website%20Design' }, { label: 'Instant quote', href: '/quote' }], chips: ['Packages and prices', 'Get a quote'] };
    case 'social':
      return { text: 'We set up and manage social media pages, design posts, run ads and improve search visibility (SEO). Tell us your goals and we will recommend a plan.', links: [{ label: 'Services', href: '/services' }, { label: 'Instant quote', href: '/quote' }], chips: ['Packages and prices', 'Contact us'] };
    case 'print':
      return { text: 'We print and brand T-shirts, embroidery, ID cards, business cards, flyers, banners, stickers, shopfronts and vehicles. Printing is quoted separately, so send us what you need.', links: [{ label: 'Printing work', href: '/services/printing-artistry' }, { label: 'Get a quote', href: '/apply' }], chips: ['How do I pay?', 'Contact us'] };
    case 'registration':
      return { text: 'Yes, our Business Desk helps with PACRA, ZRA, NAPSA, ZPPA and ZICTA-related support, plus company profiles, proposals and tender documents. Contact us with what you need and we will guide you.', links: contactLinks, chips: ['Get a quote'] };
    case 'courses': {
      const lines = courses.categories().map((g) => `${g.name}: ${g.courses.map((c) => c.name).join(', ')}`).join('\n');
      const min = Math.min(...courses.COURSES.map((c) => c.fee));
      return { text: `Our short courses in Lusaka start from ${lib.moneyShort(min)}:\n${lines}`, links: [{ label: 'All courses', href: '/courses' }], chips: ['Team training', 'Certificates', 'Contact us'] };
    }
    case 'team':
      return { text: 'We run one-week workshops for institutions: cyber security awareness, IT support and networking, software testing and UX, project management, digital skills, websites, communications, design and digital marketing. Choose your workshops and we send a group quote.', links: [{ label: 'Team training', href: '/team-training' }, { label: 'Get a team quote', href: '/team-training#quote' }], chips: ['Short courses', 'Certificates', 'Contact us'] };
    case 'certificate':
      return { text: 'Every course ends with a BrandBay Certificate of Completion or Attendance. These are BrandBay certificates and are not national qualifications.', links: [{ label: 'Courses', href: '/courses' }], chips: ['Short courses', 'Team training'] };
    case 'payment':
      return { text: 'Services are billed 70% upfront and 30% on completion. Printing may need a higher deposit. We send Mobile Money and bank details once your order is confirmed.', links: [{ label: 'Terms', href: '/terms' }], chips: ['Packages and prices', 'Contact us'] };
    case 'timeline':
      return { text: 'Typical timelines: graphic design 3 to 7 working days, branding 5 to 14 working days, websites 1 to 4 weeks. Printing depends on quantity. Time starts once the deposit and content are received.', links: [{ label: 'Terms', href: '/terms' }], chips: ['Get a quote', 'Contact us'] };
    case 'hours':
      return { text: HOURS, links: contactLinks, chips: ['Get a quote', 'Contact us'] };
    case 'contact': {
      const bits = [settings.phone && `Phone/WhatsApp: ${settings.phone}`, settings.email && `Email: ${settings.email}`].filter(Boolean).join('\n');
      return { text: `${bits || 'Use our contact page and we will reply.'}\n${HOURS}`, links: contactLinks, chips: ['Packages and prices', 'Short courses'] };
    }
    case 'location':
      return { text: `You can find us at ${settings.address_1 || 'Cairo Road, Lusaka'}${settings.address_2 ? ` and ${settings.address_2}` : ''}. Please message us before visiting so we can meet you.`, links: contactLinks, chips: ['Contact us', 'Get a quote'] };
    case 'thanks':
      return { text: 'You are welcome! Is there anything else I can help with?', links: [], chips: CHIPS };
    default:
      return { text: 'I am not sure I understood that. Try one of these, or talk to our team directly.', links: contactLinks, chips: CHIPS };
  }
}

module.exports = { reply, pick, CHIPS };
