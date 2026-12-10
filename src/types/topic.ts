export interface Topic {
  id: string;
  discipline_id: string;
  name: string;
  /** Marked by the user once the topic has been studied. Missing in data saved before this field existed. */
  studied?: boolean;
  created_at: string;
}
