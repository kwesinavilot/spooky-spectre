/**
 * Brands whose sign-in pages are often copied (Spec 14). Bundled; nothing is fetched. `domains` are the
 * brand's own registrable domains. `tokens` are matched against the parts of a host name (split on dots and
 * dashes). `ccVariants` allows `<first label>.<country code>` (for example amazon.de, google.com.gh).
 */
export interface Brand {
  name: string;
  domains: string[];
  tokens: string[];
  ccVariants?: boolean;
}

export const BRANDS: Brand[] = [
  { name: 'PayPal', domains: ['paypal.com', 'paypal.me', 'paypalobjects.com'], tokens: ['paypal'], ccVariants: true },
  { name: 'Apple', domains: ['apple.com', 'icloud.com'], tokens: ['appleid', 'icloud'] },
  {
    name: 'Microsoft',
    domains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com', 'office365.com', 'sharepoint.com', 'onedrive.com', 'xbox.com'],
    tokens: ['microsoft', 'office365', 'outlook', 'onedrive', 'sharepoint', 'hotmail'],
  },
  { name: 'Google', domains: ['google.com', 'gmail.com', 'youtube.com', 'googleusercontent.com'], tokens: ['google', 'gmail'], ccVariants: true },
  { name: 'Amazon', domains: ['amazon.com', 'amazon.co.uk', 'aws.amazon.com', 'amazonaws.com'], tokens: ['amazon'], ccVariants: true },
  { name: 'Netflix', domains: ['netflix.com'], tokens: ['netflix'] },
  { name: 'Facebook', domains: ['facebook.com', 'fb.com', 'meta.com', 'messenger.com'], tokens: ['facebook'] },
  { name: 'Instagram', domains: ['instagram.com'], tokens: ['instagram'] },
  { name: 'WhatsApp', domains: ['whatsapp.com', 'whatsapp.net'], tokens: ['whatsapp'] },
  { name: 'DHL', domains: ['dhl.com'], tokens: ['dhl'], ccVariants: true },
  { name: 'MTN', domains: ['mtn.com', 'mtn.com.gh', 'mtn.co.za', 'mtnonline.com', 'mtn.ng'], tokens: ['mtn', 'mtnmomo'] },
  { name: 'Coinbase', domains: ['coinbase.com'], tokens: ['coinbase'] },
  { name: 'Binance', domains: ['binance.com'], tokens: ['binance'] },
  { name: 'MetaMask', domains: ['metamask.io'], tokens: ['metamask'] },
  { name: 'Chase', domains: ['chase.com'], tokens: ['chase'] },
  { name: 'Wells Fargo', domains: ['wellsfargo.com'], tokens: ['wellsfargo'] },
  { name: 'Bank of America', domains: ['bankofamerica.com'], tokens: ['bankofamerica'] },
  { name: 'Steam', domains: ['steampowered.com', 'steamcommunity.com'], tokens: ['steampowered', 'steamcommunity'] },
  { name: 'Spotify', domains: ['spotify.com'], tokens: ['spotify'] },
  { name: 'LinkedIn', domains: ['linkedin.com'], tokens: ['linkedin'] },
  { name: 'Dropbox', domains: ['dropbox.com'], tokens: ['dropbox'] },
  { name: 'DocuSign', domains: ['docusign.com', 'docusign.net'], tokens: ['docusign'] },
];
