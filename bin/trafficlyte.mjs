#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { evaluate } from '../dist/index.js';
const [command,file]=process.argv.slice(2);
if(command!=='evaluate'||!file){console.error('Usage: trafficlyte evaluate input.json');process.exitCode=2;}
else try { const result=evaluate(JSON.parse(readFileSync(file,'utf8'))); console.log(JSON.stringify(result,null,2)); process.exitCode=result.executionAllowed?0:1; } catch(e){console.error(e.message);process.exitCode=2;}
