import { useState, useEffect, useCallback } from 'react';
import { FaPlus } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import SortableDataTable from '../components/SortableDataTable';
import GenericForm from '../components/GenericForm';
import useAxiosPrivate from '../hooks/useAxiosPrivate';

const LINKS_URL = '/api/v1/admin/links';
const PAGE_LIMIT = 50;

// Kept outside the component: GenericForm resets its values when `fields` changes identity
const fields = [
  { name: 'name', label: 'Name', required: true },
  { name: 'url', label: 'Link (https://...)', type: 'url', required: true },
  { name: 'is_active', label: 'Is Active', type: 'checkbox', defaultValue: true }
];

const columns = [
  { header: 'Name', accessor: 'name', bold: true },
  {
    header: 'Link',
    accessor: 'url',
    render: (val) => (
      <a
        href={val}
        target="_blank"
        rel="noopener noreferrer"
        title={val}
        className="block max-w-xs truncate text-emerald-600 hover:underline"
      >
        {val}
      </a>
    )
  },
  {
    header: 'Status',
    accessor: 'is_active',
    render: (val) => (
      <span
        className={`px-2 py-1 rounded-full text-xs font-semibold ${
          val ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
        }`}
      >
        {val ? 'Active' : 'Inactive'}
      </span>
    )
  }
];

function Links() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const axiosPrivate = useAxiosPrivate();

  // Follow the cursor to the end so links can be dragged across the whole list, not just one page
  const fetchLinks = useCallback(async () => {
    try {
      setLoading(true);
      const all = [];
      let cursor = null;
      let hasMore = true;

      while (hasMore) {
        const params = { limit: PAGE_LIMIT };
        if (cursor !== null) params.cursor = cursor;

        const { data } = await axiosPrivate.get(LINKS_URL, { params });
        if (!data?.isSuccess) throw new Error(data?.message || 'Request failed');

        all.push(...(data.data || []));
        const next = data.nextCursor ?? null;
        hasMore = !!data.hasMore && next !== null && next !== cursor;
        cursor = next;
      }

      setLinks(all);
    } catch (err) {
      console.error('Error fetching links:', err);
      setError('Failed to load links');
    } finally {
      setLoading(false);
    }
  }, [axiosPrivate]);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(timer);
  }, [success]);

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
  };

  // Runs a write request, then reloads the list. Returns true when the write succeeded.
  const runMutation = async (request, successMessage, errorMessage) => {
    try {
      setLoading(true);
      setError('');
      setSuccess('');
      const { data } = await request();
      if (!data?.isSuccess) throw new Error(data?.message || 'Request failed');
      setSuccess(data.message || successMessage);
    } catch (err) {
      console.error(`${errorMessage}:`, err);
      setError(`${errorMessage}: ${err.response?.data?.message || err.message}`);
      setLoading(false);
      return false;
    }
    await fetchLinks();
    return true;
  };

  const handleEdit = (item) => {
    setEditingItem({ ...item, is_active: !!item.is_active });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFormSubmit = async (formData) => {
    const payload = {
      name: formData.name.trim(),
      url: formData.url.trim(),
      is_active: !!formData.is_active
    };
    if (!payload.name) {
      setError('Name is required');
      return;
    }

    const saved = editingItem
      ? await runMutation(
          () => axiosPrivate.put(`${LINKS_URL}/${editingItem.id}`, payload),
          'Link updated successfully',
          'Failed to update link'
        )
      : await runMutation(
          () => axiosPrivate.post(LINKS_URL, payload),
          'Link added successfully',
          'Failed to add link'
        );

    if (saved) closeForm();
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Are you sure you want to delete "${item.name}"?`)) return;
    const deleted = await runMutation(
      () => axiosPrivate.delete(`${LINKS_URL}/${item.id}`),
      'Link deleted successfully',
      'Failed to delete link'
    );
    if (deleted && editingItem?.id === item.id) closeForm();
  };

  const handleReorder = (newData, activeId, oldIndex, newIndex) => {
    const destinationItem = links[newIndex];
    if (!destinationItem) return;

    return runMutation(
      () =>
        axiosPrivate.put(`${LINKS_URL}/reorder`, {
          id: Number(activeId),
          new_position: Number(destinationItem.position || 0)
        }),
      'Link position updated successfully',
      'Failed to save new order'
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="pt-20 px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Links</h1>
              <p className="text-gray-600 mt-1">Add Webinars and Seminars, Live link here</p>
            </div>
            {!showForm && (
              <button
                onClick={() => setShowForm(true)}
                className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer font-semibold"
              >
                <FaPlus />
                <span>Add New Link</span>
              </button>
            )}
          </div>

          {(error || success) && (
            <div
              className={`mb-4 p-4 rounded-lg border-l-4 ${
                error
                  ? 'bg-red-50 border-red-500 text-red-700'
                  : 'bg-emerald-50 border-emerald-500 text-emerald-700'
              }`}
            >
              <p className="font-medium">{error || success}</p>
            </div>
          )}

          {showForm && (
            <div className="mb-8 bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto">
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {editingItem ? 'Edit Link' : 'Add New Link'}
              </h2>
              <GenericForm
                fields={fields}
                initialData={editingItem}
                onSubmit={handleFormSubmit}
                onCancel={closeForm}
                loading={loading}
              />
            </div>
          )}

          <p className="text-sm text-gray-500 mb-2">Drag rows by the handle to reorder.</p>
          <SortableDataTable
            columns={columns}
            data={links}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onReorder={handleReorder}
            loading={loading}
          />
        </div>
      </main>
    </div>
  );
}

export default Links;
