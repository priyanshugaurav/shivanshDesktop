import { useState, useEffect, useCallback, useRef } from 'react';

export const useEnquiries = (type = 'Enquiries', dependencies = []) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [meta, setMeta] = useState({ total: 0, todayIST: null, source: 'shivanshauto-mongodb' });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      if (mountedRef.current) {
        setLoading(false);
        setError('Authentication required');
      }
      return;
    }

    try {
      const response = await fetch(`/api/enquiries?type=${encodeURIComponent(type)}`, {
        headers: { Authorization: token },
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const json = await response.json();
      if (!mountedRef.current) return;

      const list = Array.isArray(json.enquiries) ? json.enquiries : [];
      setData(list);
      setMeta({
        total: json.total ?? list.length,
        todayIST: json.todayIST || null,
        source: json.source || 'shivanshauto-mongodb',
      });
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      console.error('Failed to fetch enquiries:', err);
      if (mountedRef.current) {
        setError(err.message);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [type]);

  const depsKey = JSON.stringify(dependencies);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchData();
    };
    load();
    return () => {
      active = false;
    };
  }, [fetchData, depsKey]);

  const updateEnquiryStatus = async (idOrPhone, status = 'Closed', remark = '', nextFollowupDate = null) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/enquiries/${encodeURIComponent(idOrPhone)}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token,
        },
        body: JSON.stringify({ status, remark, nextFollowupDate }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to update enquiry status');
      }
      setData((prev) => {
        if (type === 'Enquiries' && status !== 'Open') {
          return prev.filter((item) => item.id !== idOrPhone && item.Phone !== idOrPhone);
        }
        if ((type === 'Closed' || type === 'closed_enquiries') && status === 'Open') {
          return prev.filter((item) => item.id !== idOrPhone && item.Phone !== idOrPhone);
        }
        return prev;
      });
      await fetchData();
      return { success: true, message: result.message };
    } catch (err) {
      console.error('Update enquiry status failed:', err);
      return { success: false, message: err.message };
    }
  };

  const closeEnquiry = async (idOrPhone, status = 'Closed', remark = '') => {
    return updateEnquiryStatus(idOrPhone, status, remark);
  };

  const addFollowup = async (enquiryId, { remark, nextFollowupDate, outcomeType }) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/enquiries/${encodeURIComponent(enquiryId)}/followups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token,
        },
        body: JSON.stringify({ remark, nextFollowupDate, outcomeType }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to add follow-up');
      }
      await fetchData();
      return { success: true, data: result };
    } catch (err) {
      console.error('Add follow-up failed:', err);
      return { success: false, message: err.message };
    }
  };

  return {
    data,
    loading,
    error,
    lastUpdated,
    meta,
    refresh: () => {
      setLoading(true);
      return fetchData();
    },
    updateEnquiryStatus,
    closeEnquiry,
    addFollowup,
  };
};
