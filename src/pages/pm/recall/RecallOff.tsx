import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { recallState, requestRecall } from '../../../lib/addons';
import '../patients.css';
import './recall.css';

const DOES = [
  ['calendar-clock', 'Fills your available appointments', 'Messages patients who are eligible, and only offers times that are really available.'],
  ['envelope', 'Email, WhatsApp and text', 'Free email first, then the cheapest way to reach them. One follow-up if they don’t book, then it stops.'],
  ['receipt', 'Shows what it brought in', 'Who booked, who attended, what it cost and what you earned.'],
];

/** Every Campaigns page shows this one until the branch has the add-on. */
export function RecallOff() {
  const [state, setState] = useState(recallState());
  return (
    <div className="cx-pt cx-rv">
      <title>Campaigns · ConX admin</title>
      <PageHeader title="Campaigns" subtitle="Bring patients back in, and fill your available appointments" actions={null} />
      <section className="cx-pt__card cx-rv__off" aria-label="What Campaigns does">
        <ul>
          {DOES.map(([icon, title, text]) => (
            <li key={title}>
              <Icon name={icon} size={20} />
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="cx-rv__offfoot">
          <p>
            <strong className="cx-num">£25 a month</strong> for this pharmacy, plus 3p a WhatsApp message and 4p a text. Email is free.
          </p>
          {state === 'requested' ? (
            <p className="cx-rv__asked" role="status">
              <Icon name="check" size={14} /> We’ve got your request. Healthya will call you within 2 working days.
            </p>
          ) : (
            <Button
              label="Ask about Campaigns"
              variant="primary"
              onClick={() => {
                requestRecall();
                setState('requested');
              }}
            />
          )}
        </div>
      </section>
    </div>
  );
}
