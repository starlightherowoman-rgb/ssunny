export interface AgencyProfile {
  blogId: string;
  blogUrl: string;
  name: string;
  shortName: string;
  ceo: string;
  registrationNo: string;
  businessLicenseNo: string;
  address: string;
  addressDetail: string;
  phone: string;
  mobile: string;
  email: string;
  intro: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  lastSyncedAt: string;
}

export interface BlogPostItem {
  id: string;
  title: string;
  link: string;
  category: string;
  summary: string;
  thumbnail: string | null;
  pubDate: string;
  formattedDate: string;
  tags: string[];
}

export interface BlogPostsResponse {
  posts: BlogPostItem[];
  categories: string[];
  syncedAt: string | null;
  sourceUrl: string;
  error?: string;
}
