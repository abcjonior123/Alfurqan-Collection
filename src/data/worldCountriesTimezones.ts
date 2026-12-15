export interface CountryTimezoneOption {
  code: string;
  name: string;
  dialCode: string;
  timezones: string[];
}

export const WORLD_COUNTRIES_TIMEZONES: CountryTimezoneOption[] = [
  { code: 'AF', name: 'Afghanistan', dialCode: '+93', timezones: ['Asia/Kabul (UTC+04:30)'] },
  { code: 'AL', name: 'Albania', dialCode: '+355', timezones: ['Europe/Tirane (CET UTC+01:00)'] },
  { code: 'DZ', name: 'Algeria', dialCode: '+213', timezones: ['Africa/Algiers (CET UTC+01:00)'] },
  { code: 'AD', name: 'Andorra', dialCode: '+376', timezones: ['Europe/Andorra (CET UTC+01:00)'] },
  { code: 'AO', name: 'Angola', dialCode: '+244', timezones: ['Africa/Luanda (WAT UTC+01:00)'] },
  { code: 'AG', name: 'Antigua and Barbuda', dialCode: '+1-268', timezones: ['America/Antigua (AST UTC-04:00)'] },
  { code: 'AR', name: 'Argentina', dialCode: '+54', timezones: ['America/Argentina/Buenos_Aires (ART UTC-03:00)'] },
  { code: 'AM', name: 'Armenia', dialCode: '+374', timezones: ['Asia/Yerevan (AMT UTC+04:00)'] },
  {
    code: 'AU',
    name: 'Australia',
    dialCode: '+61',
    timezones: [
      'Australia/Sydney (AEST UTC+10:00)',
      'Australia/Melbourne (AEST UTC+10:00)',
      'Australia/Brisbane (AEST UTC+10:00)',
      'Australia/Adelaide (ACST UTC+09:30)',
      'Australia/Darwin (ACST UTC+09:30)',
      'Australia/Perth (AWST UTC+08:00)',
      'Australia/Hobart (AEST UTC+10:00)',
    ],
  },
  { code: 'AT', name: 'Austria', dialCode: '+43', timezones: ['Europe/Vienna (CET UTC+01:00)'] },
  { code: 'AZ', name: 'Azerbaijan', dialCode: '+994', timezones: ['Asia/Baku (AZT UTC+04:00)'] },
  { code: 'BS', name: 'Bahamas', dialCode: '+1-242', timezones: ['America/Nassau (EST UTC-05:00)'] },
  { code: 'BH', name: 'Bahrain', dialCode: '+973', timezones: ['Asia/Bahrain (AST UTC+03:00)'] },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', timezones: ['Asia/Dhaka (BST UTC+06:00)'] },
  { code: 'BB', name: 'Barbados', dialCode: '+1-246', timezones: ['America/Barbados (AST UTC-04:00)'] },
  { code: 'BY', name: 'Belarus', dialCode: '+375', timezones: ['Europe/Minsk (MSK UTC+03:00)'] },
  { code: 'BE', name: 'Belgium', dialCode: '+32', timezones: ['Europe/Brussels (CET UTC+01:00)'] },
  { code: 'BZ', name: 'Belize', dialCode: '+501', timezones: ['America/Belize (CST UTC-06:00)'] },
  { code: 'BJ', name: 'Benin', dialCode: '+229', timezones: ['Africa/Porto-Novo (WAT UTC+01:00)'] },
  { code: 'BT', name: 'Bhutan', dialCode: '+975', timezones: ['Asia/Thimphu (BTT UTC+06:00)'] },
  { code: 'BO', name: 'Bolivia', dialCode: '+591', timezones: ['America/La_Paz (BOT UTC-04:00)'] },
  { code: 'BA', name: 'Bosnia and Herzegovina', dialCode: '+387', timezones: ['Europe/Sarajevo (CET UTC+01:00)'] },
  { code: 'BW', name: 'Botswana', dialCode: '+267', timezones: ['Africa/Gaborone (CAT UTC+02:00)'] },
  {
    code: 'BR',
    name: 'Brazil',
    dialCode: '+55',
    timezones: [
      'America/Sao_Paulo (BRT UTC-03:00)',
      'America/Manaus (AMT UTC-04:00)',
      'America/Belem (BRT UTC-03:00)',
      'America/Rio_Branco (ACT UTC-05:00)',
    ],
  },
  { code: 'BN', name: 'Brunei', dialCode: '+673', timezones: ['Asia/Brunei (BNT UTC+08:00)'] },
  { code: 'BG', name: 'Bulgaria', dialCode: '+359', timezones: ['Europe/Sofia (EET UTC+02:00)'] },
  { code: 'BF', name: 'Burkina Faso', dialCode: '+226', timezones: ['Africa/Ouagadougou (GMT UTC+00:00)'] },
  { code: 'BI', name: 'Burundi', dialCode: '+257', timezones: ['Africa/Bujumbura (CAT UTC+02:00)'] },
  { code: 'CV', name: 'Cabo Verde', dialCode: '+238', timezones: ['Atlantic/Cape_Verde (CVT UTC-01:00)'] },
  { code: 'KH', name: 'Cambodia', dialCode: '+855', timezones: ['Asia/Phnom_Penh (ICT UTC+07:00)'] },
  { code: 'CM', name: 'Cameroon', dialCode: '+237', timezones: ['Africa/Douala (WAT UTC+01:00)'] },
  {
    code: 'CA',
    name: 'Canada',
    dialCode: '+1',
    timezones: [
      'America/Toronto (EST UTC-05:00)',
      'America/Vancouver (PST UTC-08:00)',
      'America/Edmonton (MST UTC-07:00)',
      'America/Winnipeg (CST UTC-06:00)',
      'America/Halifax (AST UTC-04:00)',
      'America/St_Johns (NST UTC-03:30)',
    ],
  },
  { code: 'CF', name: 'Central African Republic', dialCode: '+236', timezones: ['Africa/Bangui (WAT UTC+01:00)'] },
  { code: 'TD', name: 'Chad', dialCode: '+235', timezones: ['Africa/Ndjamena (WAT UTC+01:00)'] },
  {
    code: 'CL',
    name: 'Chile',
    dialCode: '+56',
    timezones: ['America/Santiago (CLT UTC-04:00)', 'Pacific/Easter (EAST UTC-06:00)'],
  },
  {
    code: 'CN',
    name: 'China',
    dialCode: '+86',
    timezones: ['Asia/Shanghai (CST UTC+08:00)', 'Asia/Urumqi (XJT UTC+06:00)'],
  },
  { code: 'CO', name: 'Colombia', dialCode: '+57', timezones: ['America/Bogota (COT UTC-05:00)'] },
  { code: 'KM', name: 'Comoros', dialCode: '+269', timezones: ['Indian/Comoro (EAT UTC+03:00)'] },
  {
    code: 'CD',
    name: 'Congo (Democratic Republic)',
    dialCode: '+243',
    timezones: ['Africa/Kinshasa (WAT UTC+01:00)', 'Africa/Lubumbashi (CAT UTC+02:00)'],
  },
  { code: 'CG', name: 'Congo (Republic)', dialCode: '+242', timezones: ['Africa/Brazzaville (WAT UTC+01:00)'] },
  { code: 'CR', name: 'Costa Rica', dialCode: '+506', timezones: ['America/Costa_Rica (CST UTC-06:00)'] },
  { code: 'CI', name: "Cote d'Ivoire", dialCode: '+225', timezones: ['Africa/Abidjan (GMT UTC+00:00)'] },
  { code: 'HR', name: 'Croatia', dialCode: '+385', timezones: ['Europe/Zagreb (CET UTC+01:00)'] },
  { code: 'CU', name: 'Cuba', dialCode: '+53', timezones: ['America/Havana (CST UTC-05:00)'] },
  { code: 'CY', name: 'Cyprus', dialCode: '+357', timezones: ['Asia/Nicosia (EET UTC+02:00)'] },
  { code: 'CZ', name: 'Czech Republic', dialCode: '+420', timezones: ['Europe/Prague (CET UTC+01:00)'] },
  { code: 'DK', name: 'Denmark', dialCode: '+45', timezones: ['Europe/Copenhagen (CET UTC+01:00)'] },
  { code: 'DJ', name: 'Djibouti', dialCode: '+253', timezones: ['Africa/Djibouti (EAT UTC+03:00)'] },
  { code: 'DM', name: 'Dominica', dialCode: '+1-767', timezones: ['America/Dominica (AST UTC-04:00)'] },
  { code: 'DO', name: 'Dominican Republic', dialCode: '+1-809', timezones: ['America/Santo_Domingo (AST UTC-04:00)'] },
  {
    code: 'EC',
    name: 'Ecuador',
    dialCode: '+593',
    timezones: ['America/Guayaquil (ECT UTC-05:00)', 'Pacific/Galapagos (GALT UTC-06:00)'],
  },
  { code: 'EG', name: 'Egypt', dialCode: '+20', timezones: ['Africa/Cairo (EET UTC+02:00)'] },
  { code: 'SV', name: 'El Salvador', dialCode: '+503', timezones: ['America/El_Salvador (CST UTC-06:00)'] },
  { code: 'GQ', name: 'Equatorial Guinea', dialCode: '+240', timezones: ['Africa/Malabo (WAT UTC+01:00)'] },
  { code: 'ER', name: 'Eritrea', dialCode: '+291', timezones: ['Africa/Asmara (EAT UTC+03:00)'] },
  { code: 'EE', name: 'Estonia', dialCode: '+372', timezones: ['Europe/Tallinn (EET UTC+02:00)'] },
  { code: 'SZ', name: 'Eswatini', dialCode: '+268', timezones: ['Africa/Mbabane (SAST UTC+02:00)'] },
  { code: 'ET', name: 'Ethiopia', dialCode: '+251', timezones: ['Africa/Addis_Ababa (EAT UTC+03:00)'] },
  { code: 'FJ', name: 'Fiji', dialCode: '+679', timezones: ['Pacific/Fiji (FJT UTC+12:00)'] },
  { code: 'FI', name: 'Finland', dialCode: '+358', timezones: ['Europe/Helsinki (EET UTC+02:00)'] },
  { code: 'FR', name: 'France', dialCode: '+33', timezones: ['Europe/Paris (CET UTC+01:00)'] },
  { code: 'GA', name: 'Gabon', dialCode: '+241', timezones: ['Africa/Libreville (WAT UTC+01:00)'] },
  { code: 'GM', name: 'Gambia', dialCode: '+220', timezones: ['Africa/Banjul (GMT UTC+00:00)'] },
  { code: 'GE', name: 'Georgia', dialCode: '+995', timezones: ['Asia/Tbilisi (GET UTC+04:00)'] },
  { code: 'DE', name: 'Germany', dialCode: '+49', timezones: ['Europe/Berlin (CET UTC+01:00)'] },
  { code: 'GH', name: 'Ghana', dialCode: '+233', timezones: ['Africa/Accra (GMT UTC+00:00)'] },
  { code: 'GR', name: 'Greece', dialCode: '+30', timezones: ['Europe/Athens (EET UTC+02:00)'] },
  { code: 'GD', name: 'Grenada', dialCode: '+1-473', timezones: ['America/Grenada (AST UTC-04:00)'] },
  { code: 'GT', name: 'Guatemala', dialCode: '+502', timezones: ['America/Guatemala (CST UTC-06:00)'] },
  { code: 'GN', name: 'Guinea', dialCode: '+224', timezones: ['Africa/Conakry (GMT UTC+00:00)'] },
  { code: 'GW', name: 'Guinea-Bissau', dialCode: '+245', timezones: ['Africa/Bissau (GMT UTC+00:00)'] },
  { code: 'GY', name: 'Guyana', dialCode: '+592', timezones: ['America/Guyana (GYT UTC-04:00)'] },
  { code: 'HT', name: 'Haiti', dialCode: '+509', timezones: ['America/Port-au-Prince (EST UTC-05:00)'] },
  { code: 'HN', name: 'Honduras', dialCode: '+504', timezones: ['America/Tegucigalpa (CST UTC-06:00)'] },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', timezones: ['Asia/Hong_Kong (HKT UTC+08:00)'] },
  { code: 'HU', name: 'Hungary', dialCode: '+36', timezones: ['Europe/Budapest (CET UTC+01:00)'] },
  { code: 'IS', name: 'Iceland', dialCode: '+354', timezones: ['Atlantic/Reykjavik (GMT UTC+00:00)'] },
  { code: 'IN', name: 'India', dialCode: '+91', timezones: ['Asia/Kolkata (IST UTC+05:30)'] },
  {
    code: 'ID',
    name: 'Indonesia',
    dialCode: '+62',
    timezones: [
      'Asia/Jakarta (WIB UTC+07:00)',
      'Asia/Makassar (WITA UTC+08:00)',
      'Asia/Jayapura (WIT UTC+09:00)',
    ],
  },
  { code: 'IR', name: 'Iran', dialCode: '+98', timezones: ['Asia/Tehran (IRST UTC+03:30)'] },
  { code: 'IQ', name: 'Iraq', dialCode: '+964', timezones: ['Asia/Baghdad (AST UTC+03:00)'] },
  { code: 'IE', name: 'Ireland', dialCode: '+353', timezones: ['Europe/Dublin (GMT UTC+00:00)'] },
  { code: 'IT', name: 'Italy', dialCode: '+39', timezones: ['Europe/Rome (CET UTC+01:00)'] },
  { code: 'JM', name: 'Jamaica', dialCode: '+1-876', timezones: ['America/Jamaica (EST UTC-05:00)'] },
  { code: 'JP', name: 'Japan', dialCode: '+81', timezones: ['Asia/Tokyo (JST UTC+09:00)'] },
  { code: 'JO', name: 'Jordan', dialCode: '+962', timezones: ['Asia/Amman (AST UTC+03:00)'] },
  {
    code: 'KZ',
    name: 'Kazakhstan',
    dialCode: '+7',
    timezones: ['Asia/Almaty (UTC+05:00)', 'Asia/Aqtau (UTC+05:00)'],
  },
  { code: 'KE', name: 'Kenya', dialCode: '+254', timezones: ['Africa/Nairobi (EAT UTC+03:00)'] },
  {
    code: 'KI',
    name: 'Kiribati',
    dialCode: '+686',
    timezones: ['Pacific/Tarawa (GILT UTC+12:00)', 'Pacific/Kiritimati (LINT UTC+14:00)'],
  },
  { code: 'KW', name: 'Kuwait', dialCode: '+965', timezones: ['Asia/Kuwait (AST UTC+03:00)'] },
  { code: 'KG', name: 'Kyrgyzstan', dialCode: '+996', timezones: ['Asia/Bishkek (KGT UTC+06:00)'] },
  { code: 'LA', name: 'Laos', dialCode: '+856', timezones: ['Asia/Vientiane (ICT UTC+07:00)'] },
  { code: 'LV', name: 'Latvia', dialCode: '+371', timezones: ['Europe/Riga (EET UTC+02:00)'] },
  { code: 'LB', name: 'Lebanon', dialCode: '+961', timezones: ['Asia/Beirut (EET UTC+02:00)'] },
  { code: 'LS', name: 'Lesotho', dialCode: '+266', timezones: ['Africa/Maseru (SAST UTC+02:00)'] },
  { code: 'LR', name: 'Liberia', dialCode: '+231', timezones: ['Africa/Monrovia (GMT UTC+00:00)'] },
  { code: 'LY', name: 'Libya', dialCode: '+218', timezones: ['Africa/Tripoli (EET UTC+02:00)'] },
  { code: 'LI', name: 'Liechtenstein', dialCode: '+423', timezones: ['Europe/Vaduz (CET UTC+01:00)'] },
  { code: 'LT', name: 'Lithuania', dialCode: '+370', timezones: ['Europe/Vilnius (EET UTC+02:00)'] },
  { code: 'LU', name: 'Luxembourg', dialCode: '+352', timezones: ['Europe/Luxembourg (CET UTC+01:00)'] },
  { code: 'MG', name: 'Madagascar', dialCode: '+261', timezones: ['Indian/Antananarivo (EAT UTC+03:00)'] },
  { code: 'MW', name: 'Malawi', dialCode: '+265', timezones: ['Africa/Blantyre (CAT UTC+02:00)'] },
  {
    code: 'MY',
    name: 'Malaysia',
    dialCode: '+60',
    timezones: ['Asia/Kuala_Lumpur (MYT UTC+08:00)', 'Asia/Kuching (MYT UTC+08:00)'],
  },
  { code: 'MV', name: 'Maldives', dialCode: '+960', timezones: ['Indian/Maldives (MVT UTC+05:00)'] },
  { code: 'ML', name: 'Mali', dialCode: '+223', timezones: ['Africa/Bamako (GMT UTC+00:00)'] },
  { code: 'MT', name: 'Malta', dialCode: '+356', timezones: ['Europe/Malta (CET UTC+01:00)'] },
  { code: 'MH', name: 'Marshall Islands', dialCode: '+692', timezones: ['Pacific/Majuro (MHT UTC+12:00)'] },
  { code: 'MR', name: 'Mauritania', dialCode: '+222', timezones: ['Africa/Nouakchott (GMT UTC+00:00)'] },
  { code: 'MU', name: 'Mauritius', dialCode: '+230', timezones: ['Indian/Mauritius (MUT UTC+04:00)'] },
  {
    code: 'MX',
    name: 'Mexico',
    dialCode: '+52',
    timezones: [
      'America/Mexico_City (CST UTC-06:00)',
      'America/Cancun (EST UTC-05:00)',
      'America/Chihuahua (CST UTC-06:00)',
      'America/Tijuana (PST UTC-08:00)',
    ],
  },
  {
    code: 'FM',
    name: 'Micronesia',
    dialCode: '+691',
    timezones: ['Pacific/Pohnpei (PONT UTC+11:00)', 'Pacific/Chuuk (CHUT UTC+10:00)'],
  },
  { code: 'MD', name: 'Moldova', dialCode: '+373', timezones: ['Europe/Chisinau (EET UTC+02:00)'] },
  { code: 'MC', name: 'Monaco', dialCode: '+377', timezones: ['Europe/Monaco (CET UTC+01:00)'] },
  {
    code: 'MN',
    name: 'Mongolia',
    dialCode: '+976',
    timezones: ['Asia/Ulaanbaatar (ULAT UTC+08:00)', 'Asia/Hovd (HOVT UTC+07:00)'],
  },
  { code: 'ME', name: 'Montenegro', dialCode: '+382', timezones: ['Europe/Podgorica (CET UTC+01:00)'] },
  { code: 'MA', name: 'Morocco', dialCode: '+212', timezones: ['Africa/Casablanca (WET UTC+00:00 / UTC+01:00)'] },
  { code: 'MZ', name: 'Mozambique', dialCode: '+258', timezones: ['Africa/Maputo (CAT UTC+02:00)'] },
  { code: 'MM', name: 'Myanmar', dialCode: '+95', timezones: ['Asia/Yangon (MMT UTC+06:30)'] },
  { code: 'NA', name: 'Namibia', dialCode: '+264', timezones: ['Africa/Windhoek (CAT UTC+02:00)'] },
  { code: 'NR', name: 'Nauru', dialCode: '+674', timezones: ['Pacific/Nauru (NRT UTC+12:00)'] },
  { code: 'NP', name: 'Nepal', dialCode: '+977', timezones: ['Asia/Kathmandu (NPT UTC+05:45)'] },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', timezones: ['Europe/Amsterdam (CET UTC+01:00)'] },
  {
    code: 'NZ',
    name: 'New Zealand',
    dialCode: '+64',
    timezones: ['Pacific/Auckland (NZST UTC+12:00)', 'Pacific/Chatham (CHAST UTC+12:45)'],
  },
  { code: 'NI', name: 'Nicaragua', dialCode: '+505', timezones: ['America/Managua (CST UTC-06:00)'] },
  { code: 'NE', name: 'Niger', dialCode: '+227', timezones: ['Africa/Niamey (WAT UTC+01:00)'] },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', timezones: ['Africa/Lagos (WAT UTC+01:00)'] },
  { code: 'KP', name: 'North Korea', dialCode: '+850', timezones: ['Asia/Pyongyang (KST UTC+09:00)'] },
  { code: 'MK', name: 'North Macedonia', dialCode: '+389', timezones: ['Europe/Skopje (CET UTC+01:00)'] },
  { code: 'NO', name: 'Norway', dialCode: '+47', timezones: ['Europe/Oslo (CET UTC+01:00)'] },
  { code: 'OM', name: 'Oman', dialCode: '+968', timezones: ['Asia/Muscat (GST UTC+04:00)'] },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', timezones: ['Asia/Karachi (PKT UTC+05:00)'] },
  { code: 'PW', name: 'Palau', dialCode: '+680', timezones: ['Pacific/Palau (PWT UTC+09:00)'] },
  { code: 'PS', name: 'Palestine', dialCode: '+970', timezones: ['Asia/Hebron (EET UTC+02:00)', 'Asia/Gaza (EET UTC+02:00)'] },
  { code: 'PA', name: 'Panama', dialCode: '+507', timezones: ['America/Panama (EST UTC-05:00)'] },
  { code: 'PG', name: 'Papua New Guinea', dialCode: '+675', timezones: ['Pacific/Port_Moresby (PGT UTC+10:00)'] },
  { code: 'PY', name: 'Paraguay', dialCode: '+595', timezones: ['America/Asuncion (PYT UTC-04:00)'] },
  { code: 'PE', name: 'Peru', dialCode: '+51', timezones: ['America/Lima (PET UTC-05:00)'] },
  { code: 'PH', name: 'Philippines', dialCode: '+63', timezones: ['Asia/Manila (PST UTC+08:00)'] },
  { code: 'PL', name: 'Poland', dialCode: '+48', timezones: ['Europe/Warsaw (CET UTC+01:00)'] },
  {
    code: 'PT',
    name: 'Portugal',
    dialCode: '+351',
    timezones: ['Europe/Lisbon (WET UTC+00:00)', 'Atlantic/Azores (AZOT UTC-01:00)'],
  },
  { code: 'QA', name: 'Qatar', dialCode: '+974', timezones: ['Asia/Qatar (AST UTC+03:00)'] },
  { code: 'RO', name: 'Romania', dialCode: '+40', timezones: ['Europe/Bucharest (EET UTC+02:00)'] },
  {
    code: 'RU',
    name: 'Russia',
    dialCode: '+7',
    timezones: [
      'Europe/Moscow (MSK UTC+03:00)',
      'Europe/Kaliningrad (EET UTC+02:00)',
      'Asia/Yekaterinburg (YEKT UTC+05:00)',
      'Asia/Novosibirsk (NOVT UTC+07:00)',
      'Asia/Vladivostok (VLAT UTC+10:00)',
    ],
  },
  { code: 'RW', name: 'Rwanda', dialCode: '+250', timezones: ['Africa/Kigali (CAT UTC+02:00)'] },
  { code: 'KN', name: 'Saint Kitts and Nevis', dialCode: '+1-869', timezones: ['America/St_Kitts (AST UTC-04:00)'] },
  { code: 'LC', name: 'Saint Lucia', dialCode: '+1-758', timezones: ['America/St_Lucia (AST UTC-04:00)'] },
  { code: 'VC', name: 'Saint Vincent and the Grenadines', dialCode: '+1-784', timezones: ['America/St_Vincent (AST UTC-04:00)'] },
  { code: 'WS', name: 'Samoa', dialCode: '+685', timezones: ['Pacific/Apia (WST UTC+13:00)'] },
  { code: 'SM', name: 'San Marino', dialCode: '+378', timezones: ['Europe/San_Marino (CET UTC+01:00)'] },
  { code: 'ST', name: 'Sao Tome and Principe', dialCode: '+239', timezones: ['Africa/Sao_Tome (GMT UTC+00:00)'] },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', timezones: ['Asia/Riyadh (AST UTC+03:00)'] },
  { code: 'SN', name: 'Senegal', dialCode: '+221', timezones: ['Africa/Dakar (GMT UTC+00:00)'] },
  { code: 'RS', name: 'Serbia', dialCode: '+381', timezones: ['Europe/Belgrade (CET UTC+01:00)'] },
  { code: 'SC', name: 'Seychelles', dialCode: '+248', timezones: ['Indian/Mahe (SCT UTC+04:00)'] },
  { code: 'SL', name: 'Sierra Leone', dialCode: '+232', timezones: ['Africa/Freetown (GMT UTC+00:00)'] },
  { code: 'SG', name: 'Singapore', dialCode: '+65', timezones: ['Asia/Singapore (SGT UTC+08:00)'] },
  { code: 'SK', name: 'Slovakia', dialCode: '+421', timezones: ['Europe/Bratislava (CET UTC+01:00)'] },
  { code: 'SI', name: 'Slovenia', dialCode: '+386', timezones: ['Europe/Ljubljana (CET UTC+01:00)'] },
  { code: 'SB', name: 'Solomon Islands', dialCode: '+677', timezones: ['Pacific/Guadalcanal (SBT UTC+11:00)'] },
  { code: 'SO', name: 'Somalia', dialCode: '+252', timezones: ['Africa/Mogadishu (EAT UTC+03:00)'] },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', timezones: ['Africa/Johannesburg (SAST UTC+02:00)'] },
  { code: 'KR', name: 'South Korea', dialCode: '+82', timezones: ['Asia/Seoul (KST UTC+09:00)'] },
  { code: 'SS', name: 'South Sudan', dialCode: '+211', timezones: ['Africa/Juba (CAT UTC+02:00)'] },
  {
    code: 'ES',
    name: 'Spain',
    dialCode: '+34',
    timezones: ['Europe/Madrid (CET UTC+01:00)', 'Atlantic/Canary (WET UTC+00:00)'],
  },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', timezones: ['Asia/Colombo (IST UTC+05:30)'] },
  { code: 'SD', name: 'Sudan', dialCode: '+249', timezones: ['Africa/Khartoum (CAT UTC+02:00)'] },
  { code: 'SR', name: 'Suriname', dialCode: '+597', timezones: ['America/Paramaribo (SRT UTC-03:00)'] },
  { code: 'SE', name: 'Sweden', dialCode: '+46', timezones: ['Europe/Stockholm (CET UTC+01:00)'] },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', timezones: ['Europe/Zurich (CET UTC+01:00)'] },
  { code: 'SY', name: 'Syria', dialCode: '+963', timezones: ['Asia/Damascus (AST UTC+03:00)'] },
  { code: 'TW', name: 'Taiwan', dialCode: '+886', timezones: ['Asia/Taipei (CST UTC+08:00)'] },
  { code: 'TJ', name: 'Tajikistan', dialCode: '+992', timezones: ['Asia/Dushanbe (TJT UTC+05:00)'] },
  { code: 'TZ', name: 'Tanzania', dialCode: '+255', timezones: ['Africa/Dar_es_Salaam (EAT UTC+03:00)'] },
  { code: 'TH', name: 'Thailand', dialCode: '+66', timezones: ['Asia/Bangkok (ICT UTC+07:00)'] },
  { code: 'TL', name: 'Timor-Leste', dialCode: '+670', timezones: ['Asia/Dili (TLT UTC+09:00)'] },
  { code: 'TG', name: 'Togo', dialCode: '+228', timezones: ['Africa/Lome (GMT UTC+00:00)'] },
  { code: 'TO', name: 'Tonga', dialCode: '+676', timezones: ['Pacific/Tongatapu (TOT UTC+13:00)'] },
  { code: 'TT', name: 'Trinidad and Tobago', dialCode: '+1-868', timezones: ['America/Port_of_Spain (AST UTC-04:00)'] },
  { code: 'TN', name: 'Tunisia', dialCode: '+216', timezones: ['Africa/Tunis (CET UTC+01:00)'] },
  { code: 'TR', name: 'Turkey', dialCode: '+90', timezones: ['Europe/Istanbul (TRT UTC+03:00)'] },
  { code: 'TM', name: 'Turkmenistan', dialCode: '+993', timezones: ['Asia/Ashgabat (TMT UTC+05:00)'] },
  { code: 'TV', name: 'Tuvalu', dialCode: '+688', timezones: ['Pacific/Funafuti (TVT UTC+12:00)'] },
  { code: 'UG', name: 'Uganda', dialCode: '+256', timezones: ['Africa/Kampala (EAT UTC+03:00)'] },
  { code: 'UA', name: 'Ukraine', dialCode: '+380', timezones: ['Europe/Kyiv (EET UTC+02:00)'] },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', timezones: ['Asia/Dubai (GST UTC+04:00)'] },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', timezones: ['Europe/London (GMT/BST UTC+00:00)'] },
  {
    code: 'US',
    name: 'United States',
    dialCode: '+1',
    timezones: [
      'America/New_York (EST UTC-05:00)',
      'America/Chicago (CST UTC-06:00)',
      'America/Denver (MST UTC-07:00)',
      'America/Phoenix (MST UTC-07:00 No DST)',
      'America/Los_Angeles (PST UTC-08:00)',
      'America/Anchorage (AKST UTC-09:00)',
      'Pacific/Honolulu (HST UTC-10:00)',
    ],
  },
  { code: 'UY', name: 'Uruguay', dialCode: '+598', timezones: ['America/Montevideo (UYT UTC-03:00)'] },
  {
    code: 'UZ',
    name: 'Uzbekistan',
    dialCode: '+998',
    timezones: ['Asia/Tashkent (UZT UTC+05:00)', 'Asia/Samarkand (UZT UTC+05:00)'],
  },
  { code: 'VU', name: 'Vanuatu', dialCode: '+678', timezones: ['Pacific/Efate (VUT UTC+11:00)'] },
  { code: 'VA', name: 'Vatican City', dialCode: '+39', timezones: ['Europe/Vatican (CET UTC+01:00)'] },
  { code: 'VE', name: 'Venezuela', dialCode: '+58', timezones: ['America/Caracas (VET UTC-04:00)'] },
  { code: 'VN', name: 'Vietnam', dialCode: '+84', timezones: ['Asia/Ho_Chi_Minh (ICT UTC+07:00)'] },
  { code: 'YE', name: 'Yemen', dialCode: '+967', timezones: ['Asia/Aden (AST UTC+03:00)'] },
  { code: 'ZM', name: 'Zambia', dialCode: '+260', timezones: ['Africa/Lusaka (CAT UTC+02:00)'] },
  { code: 'ZW', name: 'Zimbabwe', dialCode: '+263', timezones: ['Africa/Harare (CAT UTC+02:00)'] },
];

export function getCountryOption(countryName?: string): CountryTimezoneOption | undefined {
  if (!countryName) return undefined;
  const q = countryName.trim().toLowerCase();
  if (!q) return undefined;
  return WORLD_COUNTRIES_TIMEZONES.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.code.toLowerCase() === q ||
      (q === 'usa' && c.code === 'US') ||
      (q === 'uk' && c.code === 'GB') ||
      (q === 'uae' && c.code === 'AE')
  );
}

export function getTimezonesForCountry(countryName?: string): string[] {
  const found = getCountryOption(countryName);
  if (found) return found.timezones;
  return WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'US')!.timezones;
}

export function resolveCountryAndTimezone(
  country?: string,
  timezone?: string,
  legacyCountryOrTimezone?: string
): { country: string; timezone: string } {
  if (country) {
    const match = getCountryOption(country);
    const resolvedCountry = match?.name || country;
    const allowedTzs = match ? match.timezones : ['UTC'];
    const resolvedTz =
      timezone && allowedTzs.includes(timezone) ? timezone : timezone || allowedTzs[0];
    return { country: resolvedCountry, timezone: resolvedTz };
  }

  const legacy = (legacyCountryOrTimezone || '').trim();
  if (legacy) {
    const upper = legacy.toUpperCase();
    if (upper.includes('USA') || upper.includes('EST') || upper.includes('CST') || upper.includes('PST')) {
      const us = WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'US')!;
      const tz =
        upper.includes('PST')
          ? us.timezones[4]
          : upper.includes('CST')
            ? us.timezones[1]
            : upper.includes('MST')
              ? us.timezones[2]
              : us.timezones[0];
      return { country: us.name, timezone: tz };
    }
    if (upper.includes('UK') || upper.includes('GMT') || upper.includes('BST')) {
      const uk = WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'GB')!;
      return { country: uk.name, timezone: uk.timezones[0] };
    }
    if (upper.includes('PAK') || upper.includes('PKT')) {
      const pk = WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'PK')!;
      return { country: pk.name, timezone: pk.timezones[0] };
    }
    if (upper.includes('CA')) {
      const ca = WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'CA')!;
      return { country: ca.name, timezone: ca.timezones[0] };
    }
    if (upper.includes('AU')) {
      const au = WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'AU')!;
      return { country: au.name, timezone: au.timezones[0] };
    }
    const directCountry = WORLD_COUNTRIES_TIMEZONES.find((c) =>
      legacy.toLowerCase().includes(c.name.toLowerCase())
    );
    if (directCountry) {
      return { country: directCountry.name, timezone: directCountry.timezones[0] };
    }
  }

  return {
    country: 'United States',
    timezone: 'America/New_York (EST UTC-05:00)',
  };
}
