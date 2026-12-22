// Medistan's public contact details, as printed in the company catalogue and
// on its business card.
// One place to change them; the contact page, the footer and the structured
// data all read from here.

export const CONTACT = {
  email: "contactmedistan@gmail.com",
  /** Human-readable, and the same number in tel: form. */
  phone: "+82 10 4495 9591",
  phoneHref: "tel:+821044959591",
  /**
   * The office, as printed on the company's business card. Written in Latin
   * script in every language: it is what a courier or a customs form needs.
   */
  address: {
    street: "#B01, 18-15, Gunja-ro 13-gil",
    district: "Gwangjin-gu",
    city: "Seoul",
    country: "Republic of Korea",
    countryCode: "KR",
    /** Not on the card; the postal code the business registry lists for this address. */
    postalCode: "05001",
  },
} as const;

/** The address as two lines, for showing on a page. */
export const ADDRESS_LINES = [
  CONTACT.address.street,
  `${CONTACT.address.district}, ${CONTACT.address.city}, ${CONTACT.address.country}`,
] as const;
