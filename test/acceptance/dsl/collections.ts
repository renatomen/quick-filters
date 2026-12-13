/** Compare multisets without mutating the observation or depending on the runner's locale. */
export function ordered(names: readonly string[]): string[] {
	return [...names].sort((left, right) => {
		if (left === right) return 0;
		return left < right ? -1 : 1;
	});
}
