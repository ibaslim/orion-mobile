import { LegalDocument } from '@/components/legal/legal-document';
import { SubScreen } from '@/components/navigation/sub-screen';
import { PRIVACY } from '@/content/legal';

/** Privacy Policy. Outside the signed-in and auth groups, so it opens from either. */
export default function PrivacyScreen() {
  return (
    <SubScreen title={PRIVACY.title}>
      <LegalDocument document={PRIVACY} />
    </SubScreen>
  );
}
