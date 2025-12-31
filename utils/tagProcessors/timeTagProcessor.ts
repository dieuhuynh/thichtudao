import { KnowledgeBase, GameMessage } from '../../types';

export const processChangeTime = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];

    const daysToAdd = parseInt(tagParams.ngay || "0", 10);
    const monthsToAdd = parseInt(tagParams.thang || "0", 10);
    const yearsToAdd = parseInt(tagParams.nam || "0", 10);

    if (isNaN(daysToAdd) || isNaN(monthsToAdd) || isNaN(yearsToAdd) || (daysToAdd <= 0 && monthsToAdd <= 0 && yearsToAdd <= 0)) {
        console.warn("CHANGE_TIME: Invalid or no time change specified.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    let { day, month, year } = newKb.worldDate;

    // Lifespan reduction logic has been moved to a central handler in `useMainGameLoop`
    // to trigger only on year change, preventing mid-turn deaths.

    // Add years and months first
    year += yearsToAdd;
    month += monthsToAdd;

    // Add days
    day += daysToAdd;

    // Normalize months and years from day overflow
    if (day > 30) {
        const extraMonths = Math.floor((day - 1) / 30);
        month += extraMonths;
        day = ((day - 1) % 30) + 1;
    }

    // Normalize years from month overflow
    if (month > 12) {
        const extraYears = Math.floor((month - 1) / 12);
        year += extraYears;
        month = ((month - 1) % 12) + 1;
    }
    
    // Format the passed duration for the system message
    let displayYears = yearsToAdd;
    let displayMonths = monthsToAdd;
    let displayDays = daysToAdd;

    if (displayDays >= 30) {
        displayMonths += Math.floor(displayDays / 30);
        displayDays %= 30;
    }

    if (displayMonths >= 12) {
        displayYears += Math.floor(displayMonths / 12);
        displayMonths %= 12;
    }
    
    const timePassedParts: string[] = [];
    if (displayYears > 0) timePassedParts.push(`${displayYears} năm`);
    if (displayMonths > 0) timePassedParts.push(`${displayMonths} tháng`);
    if (displayDays > 0) timePassedParts.push(`${displayDays} ngày`);
    
    const timePassedMessage = timePassedParts.length > 0 ? timePassedParts.join(', ') : 'không đáng kể';

    systemMessages.push({
        id: `time-changed-${Date.now()}`,
        type: 'system',
        content: `Thời gian đã trôi qua: ${timePassedMessage}.`,
        timestamp: Date.now(),
        turnNumber: turnForSystemMessages
    });

    // If at least one day has passed, reset timeOfDay to 'Sáng'. Otherwise, keep the current time of day.
    const timeOfDay = (daysToAdd > 0 || monthsToAdd > 0 || yearsToAdd > 0) ? 'Sáng' : newKb.worldDate.timeOfDay;
    newKb.worldDate = { day, month, year, timeOfDay: timeOfDay };

    return { updatedKb: newKb, systemMessages };
};