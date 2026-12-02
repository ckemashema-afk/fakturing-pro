export type DocumentType = 'ponuda' | 'predracun' | 'racun';

export type DocumentStatus =
  | 'nacrt'
  | 'poslano'
  | 'prihvaceno'
  | 'placeno'
  | 'isteklo'
  | 'stornirano';

export type PaymentMethod = 'transakcijski' | 'gotovina' | 'kartica';

export type LegalForm = 'sp' | 'doo' | 'drugo';

export type TaxRate = 22 | 9.5 | 5 | 0;

export interface LineItem {
  id: string;
  name: string;
  description?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: TaxRate;
}

export interface Client {
  id: string;
  name: string;
  taxId: string;
  isVatPayer?: boolean;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  email: string;
  phone?: string;
  note?: string;
}

export type ClientSnapshot = Omit<Client, 'id'>;

export interface CompanyProfile {
  legalForm: LegalForm;
  name: string;
  taxId: string;
  registrationNumber: string;
  businessRegisterNote: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  issuePlace: string;
  iban: string;
  bankName: string;
  swift?: string;
  email: string;
  phone: string;
  web?: string;
  inVatSystem: boolean;
  defaultVatRate: TaxRate;
  defaultPaymentDays: number;
  defaultPurposeCode: string;
  defaultPaymentNote: string;
  defaultFooterNote: string;
  operatorName: string;
  logoDataUrl?: string;
  autoExportPdfOnSave: boolean;
  prefixes: Record<DocumentType, string>;
}

export interface CatalogItem {
  id: string;
  sku?: string;
  name: string;
  description?: string;
  unit: string;
  unitPrice: number;
  taxRate: TaxRate;
}

export interface BillingDocument {
  id: string;
  type: DocumentType;
  number: string;
  status: DocumentStatus;
  issueDate: string;
  dueDate: string;
  deliveryDate?: string;
  issuePlace: string;
  paymentMethod: PaymentMethod;
  purposeCode: string;
  referenceModel: string;
  referenceNumber: string;
  clientId?: string;
  clientSnapshot: ClientSnapshot;
  items: LineItem[];
  note: string;
  relatedDocNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  company: CompanyProfile;
  clients: Client[];
  catalog: CatalogItem[];
  documents: BillingDocument[];
}
