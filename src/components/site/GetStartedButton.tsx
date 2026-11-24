import { GET_STARTED_URL } from '../../content/site'

type Props = {
  children?: string
  className?: string
}

export function GetStartedButton({ children = 'Get Started', className = 'btn btn--primary' }: Props) {
  return (
    <a className={className} href={GET_STARTED_URL} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}
