/** Formats a YYYY-MM-DD date as DD/MM/YYYY without timezone shifts. */
export const formatDateOnly = (date: string): string => {
  const [year, month, day] = date.split('-');
  return year && month && day ? `${day}/${month}/${year}` : date;
};
