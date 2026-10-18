import LoginForm from "./login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginForm publicSignupEnabled={process.env.PUBLIC_SIGNUP_ENABLED === "true"} />;
}
