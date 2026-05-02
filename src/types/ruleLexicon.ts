export interface SharedRuleLexicon {
  watch: string[];
  reject: string[];
}

export interface ProductRuleLexicon {}

export interface RuleLexiconState {
  shared: SharedRuleLexicon;
  products: Record<string, ProductRuleLexicon>;
}
