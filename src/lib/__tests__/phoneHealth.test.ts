import { source as android } from '../phoneHealth/source.android';
import { source as ios } from '../phoneHealth/source.ios';

const day = new Date(2027, 1, 10);
const at = (d: number, h: number) => new Date(2027, 1, d, h);

const mockHealthKit = {
  isHealthDataAvailable: jest.fn(() => true),
  queryStatisticsForQuantity: jest.fn(),
  queryCategorySamples: jest.fn(),
};
const mockHealthConnect = {
  getSdkStatus: jest.fn(),
  initialize: jest.fn(async () => true),
  requestPermission: jest.fn(),
  aggregateRecord: jest.fn(),
  readRecords: jest.fn(),
};
jest.mock('@kingstinct/react-native-healthkit', () => mockHealthKit);
jest.mock('react-native-health-connect', () => mockHealthConnect);

describe('Apple Health', () => {
  it('reads the day, leaving out time in bed awake', async () => {
    mockHealthKit.queryStatisticsForQuantity.mockImplementation(async (id: string) =>
      id.includes('Step') ? { sumQuantity: { quantity: 4321.4, unit: 'count' } } : {},
    );
    mockHealthKit.queryCategorySamples.mockResolvedValue([
      { value: 0, startDate: at(9, 21), endDate: at(10, 7) },
      { value: 3, startDate: at(9, 22), endDate: at(10, 2) },
      { value: 2, startDate: at(10, 2), endDate: at(10, 3) },
      { value: 5, startDate: at(10, 3), endDate: at(10, 6) },
    ]);
    expect(await ios.read(day)).toEqual({ steps: 4321, sleepMinutes: 420, activeMinutes: null });
  });

  it('gives nothing rather than failing when Apple Health refuses', async () => {
    mockHealthKit.queryStatisticsForQuantity.mockRejectedValue(new Error('locked'));
    mockHealthKit.queryCategorySamples.mockRejectedValue(new Error('locked'));
    expect(await ios.read(day)).toEqual({ steps: null, sleepMinutes: null, activeMinutes: null });
  });
});

describe('Health Connect', () => {
  it('says when the app is missing', async () => {
    mockHealthConnect.getSdkStatus.mockResolvedValueOnce(2).mockResolvedValueOnce(3).mockRejectedValueOnce(new Error('not linked'));
    expect([await android.store(), await android.store(), await android.store()]).toEqual(['needs-app', 'ready', 'unavailable']);
  });

  it('reads what is allowed, using sleep stages where an app saved them', async () => {
    mockHealthConnect.aggregateRecord.mockImplementation(async ({ recordType }: { recordType: string }) => {
      if (recordType === 'Steps') throw new Error('not allowed');
      return { EXERCISE_DURATION_TOTAL: { inSeconds: 1800 } };
    });
    mockHealthConnect.readRecords.mockResolvedValue({
      records: [
        { startTime: at(10, 13).toISOString(), endTime: at(10, 14).toISOString(), stages: [] },
        {
          startTime: at(9, 22).toISOString(),
          endTime: at(10, 6).toISOString(),
          stages: [
            { startTime: at(9, 22).toISOString(), endTime: at(9, 23).toISOString(), stage: 1 },
            { startTime: at(9, 23).toISOString(), endTime: at(10, 6).toISOString(), stage: 4 },
          ],
        },
      ],
    });
    expect(await android.read(day)).toEqual({ steps: null, sleepMinutes: 480, activeMinutes: 30 });
  });
});
