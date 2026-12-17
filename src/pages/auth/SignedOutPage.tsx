import { Link } from 'react-router-dom';
import logo from '../../assets/conx-logo.svg';
import '../pm/account/account.css';

/** After Sign out. A page with unsaved changes asked first, before getting here. */
export function SignedOutPage() {
  return (
    <main className="cx-signedout">
      <div className="cx-acc__card cx-signedout__card">
        <img src={logo} alt="ConX" height={28} />
        <h1 className="cx-acc__h">You’re signed out</h1>
        <p className="cx-acc__p">Close this tab if you’re on a shared computer.</p>
        <Link to="/pm/home" className="cx-link">
          Sign in again
        </Link>
      </div>
    </main>
  );
}
