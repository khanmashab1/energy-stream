import { useState, useEffect, useCallback } from 'react';

export type DataSource = 'sheet' | 'devices' | string; // string for specific device ID

export const useDataSource = () => {
  const [dataSource, setDataSource] = useState<DataSource>(() => {
    return localStorage.getItem('energy-data-source') || 'sheet';
  });

  useEffect(() => {
    localStorage.setItem('energy-data-source', dataSource);
  }, [dataSource]);

  return { dataSource, setDataSource };
};
