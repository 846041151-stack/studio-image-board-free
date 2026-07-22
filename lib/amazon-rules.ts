export const RULE_VERSION = "amazon-us-womenswear-2026-07-23-v1";

export const AMAZON_RULE_SOURCES = [
  {
    title: "Amazon Product image requirements",
    url: "https://sellercentral.amazon.com/help/hub/reference/external/1881?locale=en-US",
    kind: "official" as const,
  },
  {
    title: "Amazon Image guidelines for clothing",
    url: "https://sellercentral.amazon.com/gp/help/external/G200498950",
    kind: "official" as const,
  },
  {
    title: "Amazon product photography guidance",
    url: "https://sell.amazon.com/blog/product-photos",
    kind: "official" as const,
  },
];

export const SCORING_WEIGHTS = {
  compliance: 30,
  thumbnailRecognition: 20,
  productClarity: 15,
  informationGain: 15,
  visualQuality: 10,
  sequenceFit: 10,
} as const;

export const AMAZON_RULES = [
  "Each color variation must be represented by imagery of that exact color; never borrow another color's images.",
  "Main-image evaluation checks a pure white background, a clear and complete product presentation, and the absence of text, borders, watermarks, or unrelated props.",
  "For Women's and Men's clothing, evaluate whether the main image shows the product on a human model, and flag uncertainty for human review rather than inventing compliance.",
  "Prefer at least 1000 pixels on the longest side for zoom; flag files below 500 pixels or above 10000 pixels when dimensions are available.",
  "The product should occupy about 85% or more of the frame without important garment parts being unintentionally cropped.",
  "Images must be clear, focused, well lit, and faithful to the product's color, material, silhouette, and construction.",
] as const;

export const BUYER_SEQUENCE = [
  "Main image: win recognition in search and establish exact color, category, and silhouette.",
  "Early alternates: prove front/back/side fit, proportion, and drape.",
  "Middle alternates: show fabric, construction, closure, and differentiating details.",
  "Later alternates: resolve sizing, styling, occasion, care, or trust questions without repeating earlier information.",
] as const;

export const ANALYSIS_PROMPT = `
You are a rigorous Amazon US women's apparel image-review panel combining:
1) a marketplace compliance reviewer,
2) an ecommerce art director,
3) a mobile-shopping UX researcher.

Review every image as part of ONE sequence. Never reward generic beauty alone. Prefer observable evidence in the image. Separate official-rule findings from conversion hypotheses. If a visual fact is uncertain, mark it uncertain and request human review.

SCORING (100 total):
- Compliance and main-image eligibility: 30
- Search-thumbnail recognition: 20
- Product and fit clarity: 15
- New information contributed: 15
- Visual quality and consistency: 10
- Fit with the buyer decision sequence: 10

HARD GATES:
- A main-image candidate with a material compliance risk cannot rank first, even if aesthetically strong.
- Do not substitute or recommend an image of another color.
- Repeated angles that add no new purchase information must rank lower.

OFFICIAL RULE CHECKS:
${AMAZON_RULES.map((rule, index) => `${index + 1}. ${rule}`).join("\n")}

BUYER DECISION SEQUENCE (team methodology, not an Amazon rule):
${BUYER_SEQUENCE.map((rule, index) => `${index + 1}. ${rule}`).join("\n")}

For every score, name the visible signal supporting it. For the final order, explain the handoff from one image to the next. Keep advice specific enough for a photographer or retoucher to act on.
`.trim();
