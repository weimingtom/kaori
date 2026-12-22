// Java DateTimeProxy.java (Calendar GMT) adapted to JavaScript Date (UTC).
class DateTimeProxy {
	private _date: Date;

	constructor(year?: number, month?: number, day?: number, hour?: number, min?: number, sec?: number) {
		if (year === undefined) {
			this._date = new Date();
		}
		else {
			const d = new Date(0);
			d.setUTCFullYear(year, month, day);
			d.setUTCHours(hour, min, sec, 0);
			this._date = d;
		}
	}

	public setUTCNow(): void {
		this._date = new Date();
	}

	public setNow(): void {
		this._date = new Date();
	}

	public getSecond(): number {
		return this._date.getUTCSeconds();
	}

	public getMinute(): number {
		return this._date.getUTCMinutes();
	}

	public getHour(): number {
		return this._date.getUTCHours();
	}

	public getDay(): number {
		return this._date.getUTCDate();
	}

	public getMonth(): number {
		return this._date.getUTCMonth() + 1;
	}

	public getYear(): number {
		return this._date.getUTCFullYear();
	}

	public getDayOfWeek(): number {
		// Java Calendar: Sunday=1 .. Saturday=7
		return this._date.getUTCDay() + 1;
	}

	public getDayOfYear(): number {
		const start = Date.UTC(this._date.getUTCFullYear(), 0, 1);
		const current = Date.UTC(this._date.getUTCFullYear(), this._date.getUTCMonth(), this._date.getUTCDate());
		return Math.floor((current - start) / 86400000) + 1;
	}

	public IsDaylightSavingTime(): boolean {
		// The Java implementation used a GMT Calendar, whose DST offset is 0.
		return false;
	}

	public getTicks(): number {
		return this._date.getTime();
	}

	/** Set the represented instant from a Unix time in milliseconds. */
	public setTime(ms: number): void {
		this._date = new Date(ms);
	}

	/** Expose the underlying Date (used by os.date's strftime formatting). */
	public getDate(): Date {
		return this._date;
	}

	private static readonly _t0: number = Date.now();

	public static getClock(): number {
		return (Date.now() - DateTimeProxy._t0) / 1000.0;
	}
}
