import SignInForm from '@/app/widgets/auth/SignInForm'

export default function SignInView({ expired = false }: { expired?: boolean }) {
  return <SignInForm expired={expired} />
}
