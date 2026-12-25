const test=require('node:test');
const assert=require('node:assert/strict');
const {project}=require('../access/prepare.cjs');
const env=Object.fromEntries(['PREVIEW_PASSWORD','PORTAL_PASSWORD','SESSION_KEY'].map(k=>[k,crypto.randomUUID()]));
const url='https://photos.example';
