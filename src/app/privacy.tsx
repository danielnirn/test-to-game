import { InfoPage } from '../components/InfoPage';
import { POLICY, POLICY_INTRO, PRIVACY_EMAIL, UPDATED } from '../lib/privacyPolicy';

/** The privacy policy. Open to everyone, signed in or not: app stores and parents reach it from a plain link. */
export default function Privacy() {
  return <InfoPage title="מדיניות פרטיות" updated={UPDATED} intro={POLICY_INTRO} sections={POLICY} email={PRIVACY_EMAIL} />;
}
