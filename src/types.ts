export type Language = 'en' | 'es' | 'de' | 'ru';

export type LocalizedText = Partial<Record<Language, string>> & {
  source_hash?: string;
};

export interface WorkItem {
  title: string;
  meta: string;
  category: string;
  src: string;
  status: string;
  titles?: LocalizedText;
  description?: LocalizedText;
  price?: string;
  metadata?: LocalizedText;
  languages?: Language[];
}

export interface SeriesItem {
  name: string;
  labels: LocalizedText;
  languages?: Language[];
}

export interface ExhibitionItem {
  title: LocalizedText;
  year?: string;
  languages?: Language[];
  poster?: string;
  details?: LocalizedText;
  subtitle?: LocalizedText;
  description?: LocalizedText;
  visualization?: string;
}

export interface EditorialLink {
  url: string;
  label: LocalizedText;
}

export interface EditorialImage {
  src: string;
  caption?: LocalizedText;
}

export interface EditorialItem {
  id: string;
  title: LocalizedText;
  meta?: LocalizedText;
  body?: Partial<Record<Language, string[]>>;
  description?: LocalizedText;
  image?: string;
  image_caption?: LocalizedText;
  images?: EditorialImage[];
  links?: EditorialLink[];
  selected_exhibitions?: {
    heading: LocalizedText;
    entries: EditorialLink[];
  };
}

export interface GalleryContent {
  works: WorkItem[];
  series: SeriesItem[];
  biography: LocalizedText;
  portrait: string;
  education: Record<Language, string[]>;
  exhibitions: ExhibitionItem[];
  press: EditorialItem[];
  projects: EditorialItem[];
}
