import { Router } from 'express';
import { readActiveBearer } from '../auth/auth.middleware';
import { rateLimit } from '../../core/rateLimit';
import { getForm, submitForm } from './form.service';

// Public: anyone with the link fills an open form, logged in or not.
export const formRouter = Router();

formRouter.get('/:uid', async (req, res) => {
	res.json(await getForm(String(req.params.uid)));
});

// A whole class may answer at once behind one IP.
formRouter.post('/:uid', rateLimit(120, 60_000), async (req, res) => {
	res.status(201).json(await submitForm(String(req.params.uid), req.body, await readActiveBearer(req)));
});
