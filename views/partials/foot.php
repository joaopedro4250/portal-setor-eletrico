</main>
<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/apexcharts"></script>
<script src="assets/js/portal.js"></script>
<?php foreach (($scripts ?? []) as $s): ?>
<script src="<?= htmlspecialchars($s) ?>"></script>
<?php endforeach; ?>
</body>
</html>