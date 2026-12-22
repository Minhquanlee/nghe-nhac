/** The picture inside a music file. */
export interface CoverPicture {
  mime: string;
  data: Uint8Array;
}

/** What a music file says about itself. */
export interface SongTags {
  title?: string;
  artist?: string;
  album?: string;
  cover?: CoverPicture;
}
