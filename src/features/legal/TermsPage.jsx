import { LegalPage } from './LegalPage';
import { TERMS_PATH, terms } from './terms';

export default function TermsPage() {
  return <LegalPage doc={terms} slug="terms" path={TERMS_PATH} description="Spill the Bill Terms & Conditions: buying, selling, offers, shipping, refunds, fees and withdrawals on our preloved marketplace." />;
}
