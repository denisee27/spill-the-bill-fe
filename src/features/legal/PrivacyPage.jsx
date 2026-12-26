import { LegalPage } from './LegalPage';
import { PRIVACY_PATH } from './meta';
import { privacy } from './privacy';

export default function PrivacyPage() {
  return <LegalPage doc={privacy} slug="privacy" path={PRIVACY_PATH} description="How Spill the Bill collects, uses and protects personal data under Indonesia’s Personal Data Protection Law (UU PDP)." />;
}
