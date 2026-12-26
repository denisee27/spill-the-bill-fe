// Client-side mirrors of backend listing rules (spill-the-bill-be listing.service.js
// and domain/contact-filter.js). The backend stays the source of truth.

const CONTACT_PATTERNS = [
  { kind: 'phone number', re: /(?:\+?62|\b0)[\s.-]?8(?:[\s.-]?\d){7,11}\b/ },
  { kind: 'phone number', re: /\b\d(?:[\s.-]?\d){9,13}\b/ },
  { kind: 'e-mail address', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { kind: 'link', re: /\b(?:https?:\/\/|www\.)\S+/i },
  { kind: 'link', re: /\b[a-z0-9-]+\.(?:com|id|co\.id|net|org|me|ly|link|io|shop|store)\b(?:\/\S*)?/i },
  { kind: 'messaging app', re: /\b(?:whats\s*app|wa\.me|watsap|whatsapp|telegram|t\.me|line\s*id|wechat)\b/i },
  { kind: 'social handle', re: /(^|\s)@[a-z0-9._]{3,}/i },
];

/** First kind of contact detail found in the text, or null. */
export const findContactInfo = (text) => {
  if (!text) return null;
  for (const { kind, re } of CONTACT_PATTERNS) if (re.test(text)) return kind;
  return null;
};

export const CONDITION_HELP = {
  NEW: 'Never used. Tags or packaging may still be on.',
  LIKE_NEW: 'Worn once or twice. No defects at all.',
  GOOD: 'Used with care. Minor signs of wear.',
  FAIR: 'Visible wear or small defects — describe them.',
};

export const PACKAGE_LABEL = {
  SMALL: { name: 'Small', example: 'Tops, accessories' },
  MEDIUM: { name: 'Medium', example: 'Jeans, jackets, shoes' },
  LARGE: { name: 'Large', example: 'Coats, bags, bundles' },
};

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

/** Validate the whole form; returns { field: message }. Messages match the backend. */
export const validateListing = (f, { photos, video, uploading, defectPhotos = [] }) => {
  const e = {};
  const name = f.name.trim();
  if (name.length < 5) e.name = 'Title must be at least 5 characters';
  else if (name.length > 80) e.name = 'Title can be up to 80 characters';
  const desc = f.description.trim();
  if (desc.length < 20) e.description = 'Description must be at least 20 characters';
  else if (desc.length > 3000) e.description = 'Description can be up to 3000 characters';
  for (const [key, label] of [['name', 'title'], ['description', 'description'], ['brand', 'brand'], ['size', 'size']]) {
    const kind = findContactInfo(f[key]);
    if (kind && !e[key]) e[key] = `Please remove the ${kind} from the ${label}. Buyers and sellers talk through price negotiation only.`;
  }
  if (!f.categoryId) e.categoryId = 'Choose a category';
  if (!f.condition) e.condition = 'Choose the condition';
  // Preloved = no returns, so defects must be listed (what and where).
  if (f.hasFlaws !== true && f.hasFlaws !== false) e.flaws = 'Tell buyers whether the item has any defects';
  else if (f.hasFlaws && f.flawNotes.trim().length < 10) e.flaws = 'Describe each defect and where it is (at least 10 characters)';
  else if (f.hasFlaws && findContactInfo(f.flawNotes)) e.flaws = `Please remove the ${findContactInfo(f.flawNotes)} from the defect notes.`;
  if (!Number.isInteger(f.price) || f.price < 1000) e.price = 'Price must be a whole number of at least Rp1.000';
  else if (f.price > 1_000_000_000) e.price = 'That price is too high';
  const stock = Number(f.stock);
  if (!Number.isInteger(stock) || stock < 1 || stock > 99) e.stock = 'Stock must be between 1 and 99';
  const w = Number(f.weightGrams);
  if (!Number.isInteger(w) || w < 1 || w > 50000) e.weightGrams = 'Weight must be between 1 g and 50 kg';
  if (f.packageSize === 'CUSTOM') {
    for (const k of ['lengthCm', 'widthCm', 'heightCm']) {
      const v = Number(f[k]);
      if (!Number.isInteger(v) || v < 1 || v > 200) e.dimensions = 'Enter the package length, width and height (1–200 cm)';
    }
  }
  if (uploading) e.media = 'Wait for your uploads to finish';
  else if (!photos.filter((p) => p.id && !p.error).length) e.media = 'Add at least one photo';
  else if (video?.status === 'FAILED') e.media = 'Remove the video that failed to process';
  if (f.hasFlaws === true && !uploading && !defectPhotos.filter((p) => p.id && !p.error).length) e.defectPhotos = 'Add at least one photo of the defects';
  return e;
};

/** Read a local video's duration (seconds) before uploading. */
export const videoDuration = (file) =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(v.duration) ? v.duration : null);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    v.src = url;
  });
