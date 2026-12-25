import { permanentRedirect } from "next/navigation";

export default function OnboardingRedirectPage() {
  permanentRedirect("/claim");
}
