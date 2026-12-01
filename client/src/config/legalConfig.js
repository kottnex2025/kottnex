const env = import.meta.env

// Set these public values in .env locally and in Vercel for deployed builds.
export const business = {
  legalName: env.VITE_BUSINESS_LEGAL_NAME || '',
  brandName: env.VITE_BUSINESS_BRAND_NAME || '',
  address: env.VITE_BUSINESS_ADDRESS || '',
  gstin: env.VITE_BUSINESS_GSTIN || '',
  email: env.VITE_BUSINESS_EMAIL || '',
  primaryPhone: env.VITE_BUSINESS_PHONE || '',
  secondaryPhone: env.VITE_BUSINESS_SECONDARY_PHONE || '',
  whatsappUrl: env.VITE_BUSINESS_WHATSAPP_URL || '',
  grievanceOfficer: env.VITE_GRIEVANCE_OFFICER || '',
  grievanceHours: env.VITE_GRIEVANCE_HOURS || '',
}

export const policyMeta = { version: env.VITE_LEGAL_VERSION || '1.0', lastUpdated: env.VITE_LEGAL_LAST_UPDATED || '' }

export const legalPolicies = {
  privacy: { title: 'Privacy Policy', description: 'How we collect, use, protect and retain personal information.', sections: [['Data we collect', 'We collect account, contact, address, order, payment-status, support, device and cookie information needed to operate the store.'], ['Why we process it', 'We use information for orders, delivery, payments, support, fraud prevention, security, analytics and legal compliance. Marketing requires separate opt-in.'], ['Service providers', 'Information may be processed by authentication, payment, media hosting, cloud hosting, courier, analytics and communication providers only as needed for their services.'], ['Retention and rights', 'You may request access, correction, deletion or withdrawal of consent using the privacy contact. Some records may be retained for legal, tax or accounting duties.'], ['Cookies', 'Essential cookies run the store. Optional cookies are controlled through Cookie Preferences.']] },
  terms: { title: 'Terms & Conditions', description: 'Terms governing access, purchases, accounts and customer rights.', sections: [['Orders and availability', 'An order is an offer to buy. Orders may be accepted, cancelled or limited for stock, pricing, payment verification, fraud or delivery reasons, without limiting statutory consumer rights.'], ['Pricing and payments', 'Prices are in Indian Rupees. Applicable tax, shipping and COD information is shown before payment. Genuine errors may be corrected before dispatch.'], ['Accounts and communications', 'Keep credentials confidential and provide accurate information. Promotional communications require separate opt-in.'], ['Returns, cancellation and shipping', 'These matters are governed by the linked policies and applicable consumer law.'], ['Acceptable use and disputes', 'Do not misuse the store or interfere with security. Indian law applies without limiting consumer remedies.']] },
  returns: { title: 'Return & Refund Policy', description: 'Return, exchange and refund information.', sections: [['Return window', 'Eligible returns and exchanges must be requested within the period displayed for the product or order.'], ['Eligibility', 'Items must meet the published return conditions, except for damaged, defective or incorrect products.'], ['Refunds', 'Approved refunds are initiated to the original payment method. COD refunds may require correct bank or UPI details.'], ['Inspection', 'Return requests and received items may be inspected before approval.']] },
  cancellation: { title: 'Cancellation Policy', description: 'Cancellation terms for orders.', sections: [['Before dispatch', 'Cancellation may be requested before dispatch through your account or support and is confirmed only after acknowledgement.'], ['After dispatch', 'Cancellation after dispatch is not guaranteed; eligible orders may use the return process.'], ['Seller cancellation', 'Orders may be cancelled for unavailable stock, genuine errors, failed verification, suspected fraud or delivery constraints.']] },
  shipping: { title: 'Delivery Policy', description: 'Order processing, delivery and shipment information.', sections: [['Processing and estimates', 'Processing and delivery estimates are indicative and may vary by location, courier coverage, availability, holidays and operational conditions.'], ['Charges and serviceability', 'Shipping and COD charges, if applicable, appear before payment. Delivery is limited to serviceable areas.'], ['Tracking and delays', 'Tracking is shared when available. Contact support if a shipment is materially delayed or appears lost.'], ['Address and attempts', 'Provide a complete address and reachable phone number. Failed attempts, refusal or incorrect details can result in return-to-origin and applicable charges.']] },
  about: { title: 'About Us', description: 'Learn about our brand and shopping approach.', sections: [['Our approach', 'We focus on clear product information, dependable quality and a straightforward shopping experience.'], ['Shopping with us', 'We aim to provide secure checkout, reliable order communication and responsive customer support.']] },
  cookies: { title: 'Cookie Preferences', description: 'Manage optional cookie categories for this store.', sections: [['Essential cookies', 'These are required for core store functions and cannot be switched off.'], ['Functional cookies', 'These remember preferences that improve your experience.'], ['Analytics cookies', 'These help us understand how visitors use the store.'], ['Marketing cookies', 'These help measure and personalise promotional communications.']] },
}

export const cookieStorageKey = 'kotnex_cookie_preferences_v1'
export const cookieDefaults = { essential: true, functional: false, analytics: false, marketing: false }
