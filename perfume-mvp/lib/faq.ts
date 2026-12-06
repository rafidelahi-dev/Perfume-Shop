export type FaqGroup = { title: string; items: { q: string; a: string }[] }

// Plain-text answers: rendered on /faq and reused verbatim in the FAQPage JSON-LD.
export const FAQ: FaqGroup[] = [
  {
    title: "Buying",
    items: [
      { q: "What is Cloud PerfumeBD?", a: "Cloud PerfumeBD is Bangladesh's community-driven perfume marketplace. Sellers post full bottles, partials and decants in one place, so you can compare real prices instead of searching through Facebook groups." },
      { q: "How do I buy a perfume?", a: "Find a sell post you like, then message the seller directly using the contact options on the post (such as WhatsApp, Messenger or phone). You agree on payment and delivery or meetup together. There is no checkout on the site." },
      { q: "What is a decant, and what is a partial?", a: "A decant is a small amount of perfume poured from an original bottle into a travel-size atomizer, sold by the ml, so you can try a fragrance without buying the full bottle. A partial is an original bottle that has already been used and is sold with some perfume left. A full bottle is sold sealed or unused." },
      { q: "Does Cloud PerfumeBD sell the perfumes or take payment?", a: "No. Cloud PerfumeBD is the place where buyers and sellers meet. Payment and delivery are arranged directly between you and the seller, and the site does not handle your money." },
      { q: "How do I know a seller is trustworthy?", a: "Sellers confirm their phone number before posting. You can also check a seller's profile, their other posts and their ratings. Ask for real photos, batch codes and proof of purchase before you pay, and be careful with deals that look too good to be true." },
      { q: "Can I ask for a perfume nobody is selling?", a: "Yes. Post it on the Wanted board and sellers who have it can contact you." },
    ],
  },
  {
    title: "Selling",
    items: [
      { q: "How do I become a seller?", a: "Create a free account, confirm your phone number, and open your dashboard. Every account can post, so there is no separate application or approval step." },
      { q: "How do I make a sell post?", a: "Go to your dashboard, open Listings and add a new post. Pick the perfume, choose whether it is a full bottle, a partial or decants, set your prices, add photos and publish." },
      { q: "How do I price decants?", a: "For decants you set a price for each size you offer, such as 5 ml or 10 ml. The pricing tools in your dashboard can suggest prices from your costs and the margin you want." },
      { q: "Can I add many perfumes at once?", a: "Yes. Use bulk import in your dashboard to add several perfumes in one go instead of creating them one by one." },
      { q: "What are the rules for posting?", a: "Only post genuine perfumes, describe them honestly (fill level, batch, condition) and use your own photos. Posts that break the Terms of Service can be hidden, and repeat offenders can be banned." },
    ],
  },
  {
    title: "Account and safety",
    items: [
      { q: "Is it free to join?", a: "Creating an account and browsing sell posts is free." },
      { q: "I forgot my password. What do I do?", a: "Use the reset option on the login page. We email you a 6-digit code to set a new password." },
      { q: "How do I report a problem or a seller?", a: "Contact us through the Help Center with the details and a link to the post. We review reports and can flag or remove posts and accounts." },
      { q: "How do I delete my account?", a: "You can delete your account from your profile page in the dashboard. If you need help, contact us through the Help Center." },
    ],
  },
  {
    title: "Perfume basics",
    items: [
      { q: "How do I know if a perfume is genuine?", a: "Compare the bottle, box, batch code and sprayer with the official product, buy from sellers with a track record, and ask for photos of the batch code and receipt. Our blog has guides on spotting fakes." },
      { q: "Which perfumes last in Bangladesh's heat and humidity?", a: "Fresh citrus scents fade quickly in humid heat, while woody, amber and musky scents usually hold up better. Read the climate notes in reviews on each fragrance page to see what real users in Bangladesh say." },
    ],
  },
]
