import { evaluate } from '../dist/index.js';
import { scenario,approve } from './refund.mjs';
const normal=scenario(2500), high=scenario(), specialist={...normal,assessment:{...normal.assessment,domainMatch:false}};
for(const [label,input] of [['$25 refund',normal],['Missing receipt',{...normal,evidence:[]}],['$750 refund',high],['Manager approves $750',approve(high)],['Specialist needed',specialist],['Specialist approves',approve(specialist,'specialist')],['$1,250 refund',scenario(125000)]]){const r=evaluate(input);console.log(label.padEnd(25)+' '+r.route.padEnd(12)+' '+r.reasons.join(', '));}
