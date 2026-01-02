seed:
	node --env-file=.env -r ts-node/register scripts/nace-codes-seed/seed.ts $(FLAGS)
benchmark:
	 ts-node scripts/run-classification-tests.ts $(FLAGS)
