export type PageStep =
  | 'opening'
  | 'login'
  | 'letter'
  | 'location'
  | 'datetime'
  | 'outfit'
  | 'outfitMessage'
  | 'review'
  | 'success';

export interface VenueOption {
  id: string;
  name: string;
  district: string;
  address: string;
  description: string;
  imageUrl: string;
  mapUrl: string;
}

export interface SelectedVenue {
  id: string;
  name: string;
  address: string;
  isCustom: boolean;
  customNote?: string;
  mapUrl?: string;
}

export interface StyleOption {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  accentHex: string;
}

export interface ColorOption {
  id: string;
  name: string;
  englishName: string;
  swatchHex: string;
  borderHex?: string;
}

export interface OutfitSelection {
  styleId: string;
  styleName: string;
  colorId: string;
  colorName: string;
  customColor?: string;
  note?: string;
  referenceImageId?: string | null;
}

export interface InvitationDraft {
  venue: SelectedVenue | null;
  date: string | null;
  time: string | null;
  outfit: OutfitSelection | null;
  personalNote: string;
}

export interface ConfirmedSubmission {
  submissionId: string;
  participant: string;
  venue: SelectedVenue;
  date: string;
  formattedDate: string;
  time: string;
  outfit: OutfitSelection;
  personalNote?: string;
  submittedAt: string;
}
